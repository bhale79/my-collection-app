#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// DELETE A CUSTOM COLUMN (columndelete, 2026-12-31 — real Chromium, the REAL app)
//
// Customer Drew, report #90: "I want to delete custom colum I made cant see how
// to do that". [stated] Brad 2026-12-31 15:50 CT "Yes": one Delete this column
// button on the table and in Preferences; it says how many items have something
// in the column and asks first; what was typed stays in the Google Sheet.
//   A  Drew's case: an EMPTY collection, one column, deleted from the table
//   B  a column with values: asked with the count; No changes nothing; Yes takes it
//      off both tables, the sort, the item page, Update Info, reports, + Add, the
//      Duplicate Checker and "Number new items for me" — and the items keep the value
//   C  Preferences: Delete, the "Deleted — bring it back" line, Bring it back
//   D  a deleted column with something in it is never handed to a new column
//   E  only a column he MADE and named can be deleted
//   X  planted offenders
// ═══════════════════════════════════════════════════════════════════════════
'use strict';
const { plantsOn, plantsSkipped } = require('./lib/plants');
const fs = require('fs'), path = require('path');
let chromium;
try { chromium = require('playwright').chromium; }
catch (e) { console.log('FAILED  —  columndelete_tests needs playwright and it is not installed.'); process.exit(1); }
const APP = path.join(__dirname, '..', 'app');
const rd = f => fs.readFileSync(path.join(APP, f), 'utf8');
let pass = 0, fail = 0;
function T(n, cond, detail) { console.log((cond ? 'PASS' : 'FAIL') + '  ' + n + (cond ? '' : '  -> ' + String(JSON.stringify(detail)).slice(0, 700))); cond ? pass++ : fail++; }
function planted(src, from, to, what) {
  if (src.indexOf(from) < 0) throw new Error('planted ' + what + ': the line moved; update this test');
  return src.replace(from, to);
}
async function open(browser, items, files) {
  const pg = await browser.newPage({ viewport: { width: 1600, height: 950 } });
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**', r => { const u = r.request().url(), base = u.split('?')[0];
    for (const f of Object.keys(files || {})) if (base.endsWith('/app/' + f)) return r.fulfill({ body: files[f], contentType: 'application/javascript' });
    return u.startsWith('file://') ? r.continue() : r.abort(); });
  await pg.goto('file://' + path.join(APP, 'index.html'), { waitUntil: 'domcontentloaded' });
  await pg.waitForTimeout(1000);
  await pg.evaluate(items => {
    localStorage.clear();
    window.wait = ms => new Promise(z => setTimeout(z, ms));
    state.user = { email: 'support@therailroster.com', name: 'Drew' };
    state.masterData = [{ itemNum: '2343', roadName: 'Santa Fe', itemType: 'Diesel', variation: '' }];
    try { _rebuildMasterIndex(); } catch (e) {}
    state.personalData = items;
    ['auth-screen', 'beta-gate'].forEach(id => { const e = document.getElementById(id); if (e) e.style.display = 'none'; });
    document.getElementById('app').classList.add('active');
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.getElementById('page-browse').classList.add('active');
    filterOwned(); _renderCollectionHeader(); renderBrowse();
    window.ths = () => [...document.querySelectorAll('#page-browse .item-table thead th[data-col]')].map(t => t.dataset.col);
    window.dlg = () => { const y = document.getElementById('_ac-yes'); return y ? y.closest('div[style*="fixed"]').textContent : ''; };
    window.press = async id => { document.getElementById(id).click(); await wait(120); };
    window.menu = () => { rrTableAddMenu('collection'); const n = [...document.querySelectorAll('#rr-addcol .rr-addcol-item')].map(b => b.firstChild.textContent.trim()); document.getElementById('rr-addcol').remove(); return n; };
  }, items);
  return { pg, errs };
}
const ITEMS = () => ({
  '101': { inventoryId: '101', itemNum: '2343', variation: '', owned: true, condition: 8, row: 2, custom1: 'Bob', custom2: '000355' },
  '102': { inventoryId: '102', itemNum: '2343', variation: '', owned: true, condition: 7, row: 3, custom1: 'Ann' },
  '103': { inventoryId: '103', itemNum: '2343', variation: '', owned: true, condition: 6, row: 4 },
});
const NAME = () => {
  rrFieldClaimCustom('custom1', 'Owner <b>'); rrFieldClaimCustom('custom2', 'Inv #');
  rrTableVisible('collection'); rrTableSave('forsale', ['desc', 'custom1']);
  _rrDetailFieldsWrite(['condition', 'uf_custom1', 'uf_custom2']);
  rrNextInvChoose('custom1'); rrDupColChoose('custom1');
  _collSortSetLevels([{ col: 'custom1', dir: 'asc' }, { col: 'roadName', dir: 'desc' }]);
  state._fsSort = { col: 'custom1', dir: 'asc' };
};
// Section B, also run against each planted file
async function sectionB(browser, files) {
  const { pg, errs } = await open(browser, ITEMS(), files);
  await pg.evaluate(NAME);
  const r = await pg.evaluate(async () => {
    const o = {};
    _collColEdit(true); await wait(100);
    o.btns = [...document.querySelectorAll('#page-browse .rr-th-delete')].map(b => b.closest('th').dataset.col);
    const del = () => document.querySelector('#page-browse th[data-col="custom1"] .rr-th-delete');
    o.label = del().getAttribute('aria-label') + '|' + del().textContent;
    del().click(); await wait(120); o.ask = dlg(); o.raw = !!document.querySelector('div[style*="100080"] b');
    await press('_ac-no');
    o.afterNo = [rrFieldLabel(RR_USER_FIELDS.find(f => f.key === 'custom1')), ths().indexOf('custom1') > 0, rrFieldDeleted('custom1')];
    del().click(); await wait(120); await press('_ac-yes');
    o.ths = ths(); o.fs = rrTableVisible('forsale'); o.again = rrTableVisible('collection');
    o.sort = _collSortLevels(); o.fsSort = state._fsSort;
    o.detail = _rrDetailFieldCfg();
    o.forItem = rrUserFieldsForItem(state.personalData['101']).map(f => f.key);
    o.report = _rbColumns([{ pd: state.personalData['101'] }], { colEnabled: { custom1: true } }).map(c => c.key).filter(k => /^custom/.test(k));
    o.menu = menu(); o.dup = rrDupColChosen(); o.next = rrNextInvColumn(); o.choices = rrDupColChoices().map(c => c.key);
    o.values = [state.personalData['101'].custom1, state.personalData['102'].custom1];
    o.free = rrTagFreeCustomSlot(); o.gone = rrFieldDeleted('custom1');
    _imp = Object.assign(_imp || {}, { mappings: {} }); o.imp = _impFreeCustomSlot();
    _collColEdit(false);
    showItemDetailPage(0, '101'); await wait(500);
    o.page = document.getElementById('page-itemdetail').textContent;
    return o;
  });
  await pg.close();
  return { r, errs };
}
(async () => {
  const ex = '/opt/pw-browsers/chromium';
  const browser = await chromium.launch(fs.existsSync(ex) ? { executablePath: ex } : {});
  { // A: Drew
    const { pg, errs } = await open(browser, {});
    const r = await pg.evaluate(async () => {
      const o = {};
      rrFieldClaimCustom('custom1', 'Shelf'); _renderCollectionHeader(); o.before = ths().indexOf('custom1') > 0;
      _collColEdit(true); await wait(60);
      document.querySelector('#page-browse .rr-th-delete').click(); await wait(120); o.ask = dlg(); await press('_ac-yes');
      o.after = ths().indexOf('custom1'); o.on = rrFieldEnabled(RR_USER_FIELDS.find(f => f.key === 'custom1')); o.free = rrTagFreeCustomSlot(); o.menu = menu();
      _collColEdit(false);
      rrFieldClaimCustom('custom1', 'Paint'); o.reuse = [rrTableVisible('collection').indexOf('custom1') > 0, rrPrefRead('lv_deleted_custom1')];
      return o;
    });
    T('A: the column is on the table, then gone, switched off', r.before && r.after === -1 && r.on === false, r);
    T('A: it asked, and said nothing is in it', /Delete this column\?/.test(r.ask) && /“Shelf”/.test(r.ask) && /None of the items/.test(r.ask), r.ask);
    T('A: the slot is a spare again, no leftover name in + Add', r.free === 'custom1' && !r.menu.some(n => /Shelf|Custom 1/.test(n)), r);
    T('A: a new column in that slot joins the table by itself and is not marked deleted', r.reuse[0] && !r.reuse[1], r.reuse);
    T('A: no page errors', !errs.length, errs);
    await pg.close();
  }
  { // B
    const { r, errs } = await sectionB(browser);
    T('B/E: Delete is on his named columns only', JSON.stringify(r.btns) === '["custom1","custom2"]' || JSON.stringify(r.btns.sort()) === '["custom1","custom2"]', r.btns);
    T('B: the button says what it does', r.label === 'Delete this column|Delete', r.label);
    T('B: it says how many items have something in it, and that it stays in the Google Sheet', /on 2 items/.test(r.ask) && /stays in your Google Sheet/.test(r.ask) && /What I track/.test(r.ask), r.ask);
    T('B: the name is shown as typed, never as page code', /Owner <b>/.test(r.ask) && !r.raw, [r.ask, r.raw]);
    T('B: Keep it changes nothing', r.afterNo[0] === 'Owner <b>' && r.afterNo[1] && !r.afterNo[2], r.afterNo);
    T('B: off My Collection (and it stays off) and For Sale; the other column stays', r.ths.indexOf('custom1') < 0 && r.again.indexOf('custom1') < 0 && r.fs.indexOf('custom1') < 0 && r.ths.indexOf('custom2') > 0, [r.ths, r.fs]);
    T('B: out of both sorts; the next level leads', r.sort.length === 1 && r.sort[0].col === 'roadName' && r.sort[0].dir === 'desc' && r.fsSort === null, [r.sort, r.fsSort]);
    T('B: off the item page and Update Info though the item has a value', r.detail.indexOf('uf_custom1') < 0 && r.forItem.indexOf('custom1') < 0 && r.forItem.indexOf('custom2') >= 0 && !/Bob/.test(r.page) && !/Custom 1/.test(r.page), [r.detail, r.forItem]);
    T('B: off reports, even one that had it ticked', JSON.stringify(r.report) === '["custom2"]', r.report);
    T('B: not in + Add', !r.menu.some(n => /Owner|Custom 1$/.test(n)), r.menu);
    T('B: the Duplicate Checker and "Number new items for me" no longer point at it', r.dup === null && r.next === null && JSON.stringify(r.choices) === '["custom2"]', r);
    T('B: every value is still on its item', JSON.stringify(r.values) === '["Bob","Ann"]', r.values);
    T('D: a new column (or an import) gets another slot', r.free === 'custom3' && r.imp === 'custom3', [r.free, r.imp]);
    T('B: no page errors', !errs.length, errs);
  }
  { // C
    const { pg, errs } = await open(browser, ITEMS());
    await pg.evaluate(NAME);
    const r = await pg.evaluate(async () => {
      const o = {}, q = s => document.querySelector('#uf-modal-overlay ' + s);
      _openUserFieldsModal();
      o.dels = document.querySelectorAll('#uf-modal-overlay .uf-delete').length;
      const h0 = history.length;
      q('.uf-delete').click(); await wait(120); o.ask = dlg(); await press('_ac-yes');
      o.open = document.querySelectorAll('#uf-modal-overlay').length;
      o.gone = (q('.uf-gone') || {}).textContent; o.box = !!q('#uf-lbl-custom1'); o.table = ths().indexOf('custom1');
      o.tidy = _ufTidyColumns().map(c => c.key);
      q('.uf-back').click(); await wait(120);
      o.back = [rrFieldLabel(RR_USER_FIELDS.find(f => f.key === 'custom1')), rrTableVisible('collection').indexOf('custom1') > 0, _rrDetailFieldCfg().indexOf('uf_custom1') >= 0, !!q('#uf-lbl-custom1'), !!q('.uf-gone')];
      // brought back while another column took its name
      rrFieldDeleteCustom('custom1'); rrFieldClaimCustom('custom4', 'Owner <b>'); _ufRedraw();
      q('.uf-back').click(); await wait(120); o.prompt = (document.getElementById('_ap-input') || {}).value;
      document.getElementById('_ap-input').value = 'Old owner'; document.getElementById('_ap-input').closest('div[style*="fixed"]').querySelectorAll('button')[1].click(); await wait(150);
      o.renamed = rrFieldLabel(RR_USER_FIELDS.find(f => f.key === 'custom1'));
      document.querySelector('#uf-modal-overlay [data-uf-done]').click(); await wait(150);
      o.closed = !document.getElementById('uf-modal-overlay');
      // a new column in a used-up slot starts its numbering fresh; the same name keeps it
      rrPrefWrite(rrNextInvHighPref('custom5'), '900'); rrFieldClaimCustom('custom5', 'Num'); rrFieldDeleteCustom('custom5');
      rrFieldClaimCustom('custom5', 'num'); o.keep = rrPrefRead(rrNextInvHighPref('custom5'));
      rrFieldDeleteCustom('custom5'); rrFieldClaimCustom('custom5', 'Tag'); o.fresh = rrPrefRead(rrNextInvHighPref('custom5'));
      o.fixed = rrFieldDeleteCustom('subCollection');
      return o;
    });
    T('C: one Delete button per named column', r.dels === 2, r.dels);
    T('C: deleted from Preferences: same question, the screen stays open once, the table lost it', /on 2 items/.test(r.ask) && r.open === 1 && r.table === -1 && !r.box, r);
    T('C: its line says the name, the count and how to bring it back', /Owner <b>/.test(r.gone) && /2 items still have something in it/.test(r.gone) && /Bring it back/.test(r.gone), r.gone);
    T('C: Bring it back: name, table, item page, Preferences', r.back[0] === 'Owner <b>' && r.back[1] && r.back[2] && r.back[3] && !r.back[4], r.back);
    T('C: name taken meanwhile: it asks for another one', r.prompt === 'Owner <b> 2' && r.renamed === 'Old owner', [r.prompt, r.renamed]);
    T('C: Done closes the screen', r.closed, r.closed);
    T('C: same name again keeps the highest number used; a different column starts fresh', r.keep === '900' && !r.fresh, [r.keep, r.fresh]);
    T('E: a built-in field cannot be deleted', r.fixed === '', r.fixed);
    T('C: no page errors', !errs.length, errs);
    await pg.close();
  }
  if (!plantsOn()) plantsSkipped('columndelete X');
  else {
    const X = [
      ['config.js', "    if (window.rrFieldDeleted(f.key)) return false;   //", '    //', 'the item page still shows a deleted column', r => r.forItem.indexOf('custom1') >= 0],
      ['config.js', "  if (typeof rrTablesForget === 'function') rrTablesForget(key);\n", '', 'the column stays on the table (Drew)', r => r.fs.indexOf('custom1') >= 0 && r.sort.length === 2],
      ['config.js', "  if (typeof rrDetailFieldsLeave === 'function') rrDetailFieldsLeave('uf_' + key);\n", '', 'the item page list keeps it', r => r.detail.indexOf('uf_custom1') >= 0],
      ['config.js', "appConfirm(rrEsc(n ? W.askUsed(name, n) : W.askEmpty(name))", 'appConfirm((n ? W.askUsed(name, n) : W.askEmpty(name))', 'a name read as page code', r => r.raw],
      ['reports.js', "    if (typeof rrFieldDeleted === 'function' && rrFieldDeleted(f.key)) return;", '', 'a report still shows it', r => r.report.indexOf('custom1') >= 0],
      ['browse.js', "  if (c.userField && rrFieldDeleted(c.pdKey)) return false;", '', '+ Add still offers it', r => r.menu.some(n => /Custom 1$/.test(n))],
      ['import-ui.js', ' && !(typeof rrFieldDeleted === \'function\' && rrFieldDeleted(slots[i]) && rrFieldUsedCount(slots[i]))', '', 'an import is handed the deleted column', r => r.imp === 'custom1'],
    ];
    for (const [f, a, b, what, caught] of X) {
      const { r } = await sectionB(browser, { [f]: planted(rd(f), a, b, what) });
      T('X PLANTED (' + f + '): ' + what + ' — caught', !!caught(r), { forItem: r.forItem, fs: r.fs, sort: r.sort, detail: r.detail, report: r.report, menu: r.menu, imp: r.imp });
    }
  }
  await browser.close();
  console.log('\n' + (fail ? fail + ' FAILED, ' : '') + pass + ' passed' + (fail ? '' : ' — ALL GREEN'));
  process.exit(fail ? 1 : 0);
})();
