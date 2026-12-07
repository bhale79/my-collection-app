// ════════════════════════════════════════════════════════════════════════════
// giftbought_tests.js — 2026-12-06 (giftbought): the Gift list offers the places
// the collector has BOUGHT FROM as stores (PLAN_2026-12-06_GIFT_STORES_FROM_BOUGHT_FROM.md).
//
// Customer Bob (bobbers800), 2026-12-06: "I would like to be able to select the
// store", and he expected the stores to come from the places he bought his
// trains. [stated] Brad 18:44 CT "Yes" (plan), 18:53 CT "Yes" (build).
//
// The REAL app in real Chromium (tests/lib/list-layout-world.js). Only the outside
// world is stood in for (Google Sheets, the backend, the store reader, new windows).
//   S  suggestions: every contact he bought from that is not yet a store, most
//      items first, 6 then "more…"; never a contact he never bought from; never one
//      that is already a store; the count is Contacts' own (_ctBoughtCounts, read as window._ctPurchaseCounts)
//   E  one tap opens THAT contact (not a new one) with Preferred vendor ticked;
//      saved, it is a store — "Find it at E-Z Catch" searches E-Z Catch's site
//   W  no website: the box is marked and focused, nothing guessed; a KNOWN store
//      (Trainz) is offered its own address; nothing is saved by the tap
//   P  planted offenders: each wrong shape turns its check red
// Review fixes (fresh-agent review, 2026-12-06): the REAL Save is pressed and the
// Contacts read after it is SLOW (1.5 s) — the list must still show the new store;
// a name with $' keeps its words; a Website box holding "n/a" counts as empty;
// "more…" lasts one opening; the Contacts page's own #ct-f-pref chip is in the page.
// Run:  node tests/giftbought_tests.js
// ════════════════════════════════════════════════════════════════════════════
'use strict';
const fs = require('fs'), path = require('path');
const { pw, world, show, APP } = require('./lib/list-layout-world');
const { plantsOn, plantsSkipped } = require('./lib/plants');

let pass = 0, fail = 0;
function ok(name, cond, detail) {
  if (cond) { pass++; console.log('  PASS  ' + name); }
  else { fail++; console.log('  FAIL  ' + name + (detail !== undefined ? '  -> ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)).slice(0, 600) : '')); }
}
function section(t) { console.log('\n== ' + t + ' =='); }
const read = f => fs.readFileSync(path.join(APP, f), 'utf8');

const CONTACT = (id, row, business, website, pref) => ({ id, row, name: '', business, phone: '', email: '', specialties: '', notes: '',
  cardLink: '', metAt: '', dateAdded: '', address: '', website, homePhone: '', cellPhone: '', title: '', personPhoto: '', preferredVendor: !!pref });
// bought: E-Z Catch 12 (has a website), Dave's Trains 3 (none), Trainz 2 (none — a KNOWN store), Shop A-E 1 each,
// Already Store 5 (already a store), Never Shop 0. One NOT-owned item says E-Z Catch: it is not counted.
const CONTACTS = [
  CONTACT('CT-EZ', 2, 'E-Z Catch', 'https://www.ezcatch.example/', false),
  CONTACT('CT-DAVE', 3, "Dave's Trains", 'n/a', false),
  CONTACT('CT-TZ', 4, 'Trainz', '', false),
  CONTACT('CT-NEVER', 5, 'Never Shop', 'never.example', false),
  CONTACT('CT-STORE', 6, 'Already Store', 'already.example', true),
  CONTACT('CT-A', 7, "Shop $' A", 'a.example', false), CONTACT('CT-B', 8, 'Shop B', 'b.example', false),
  CONTACT('CT-C', 9, 'Shop C', 'c.example', false), CONTACT('CT-D', 10, 'Shop D', 'd.example', false),
  CONTACT('CT-E', 11, 'Shop E', 'e.example', false),
];
const BOUGHT = [['CT-EZ', 12], ['CT-DAVE', 3], ['CT-TZ', 2], ['CT-STORE', 5], ['CT-A', 1], ['CT-B', 1], ['CT-C', 1], ['CT-D', 1], ['CT-E', 1]];

const STAND_INS = () => `
(function () {
  window._t = { opened: [], writes: [] };
  const realFeature = window.rrFeatureOn;
  window.rrFeatureOn = n => n === 'giftlist' ? true : realFeature(n);
  state.personalSheetId = 'SHEET1';
  accessToken = 'tok';
  window._withTokenRetry = fn => fn();
  state.contactsData = ${JSON.stringify(CONTACTS)};
  // the Contacts sheet as rows (A..Q), so the real Save writes it and the read after it finds the change
  const COLS = c => [c.id, c.name, c.business, c.phone, c.email, c.specialties, c.notes, c.cardLink, c.metAt, c.dateAdded, c.address, c.website, c.homePhone, c.cellPhone, c.title, c.personPhoto, c.preferredVendor ? 'Yes' : ''];
  _t.contactRows = state.contactsData.map(COLS);
  // the Contacts page's own filter chip carries the id ct-f-pref too (contacts.js) — it is in the page, first
  const chip = document.createElement('button'); chip.id = 'ct-f-pref'; chip.textContent = 'Preferred'; chip.style.display = 'none';
  document.body.insertBefore(chip, document.body.firstChild);
  let k = 0;
  ${JSON.stringify(BOUGHT)}.forEach(function (b) {
    for (let i = 0; i < b[1]; i++) { k++; state.personalData['GB' + k + '|'] = { itemNum: 'GB' + k, variation: '', owned: true, purchasedFrom: b[0], row: 900 + k }; }
  });
  state.personalData['GBX|'] = { itemNum: 'GBX', variation: '', owned: false, purchasedFrom: 'CT-EZ', row: 899 };
  // one Want item, ticked on the gift list with no store yet
  state.wantData['LINK-H1|'] = { itemNum: 'LINK-H1', variation: '', name: 'Atlas O hopper 24123', manufacturer: 'Atlas O',
    priority: 'Medium', expectedPrice: '45', listType: 'Want', row: 10, link: '' };
  const realFetch = window.fetch;
  window.fetch = function (u, init) {
    if (/sheets\\.googleapis\\.com/.test(String(u))) return Promise.resolve({ json: () => Promise.resolve({ sheets: [{ properties: { title: 'Gift List' } }] }) });
    return realFetch.apply(this, arguments);
  };
  const ROWS = [['LINK-H1', '', 'Yes', '45', '', '', '', '', '', '', '', '']];
  const realGet = window.sheetsGet;
  window.sheetsGet = function (sh, range) {
    if (/Gift List/.test(String(range))) return Promise.resolve({ values: JSON.parse(JSON.stringify(ROWS)) });
    // a SLOW line: the Contacts read takes 1.5 s (longer than the 600 ms repaint)
    if (/Contacts/i.test(String(range))) return new Promise(res => setTimeout(() => res({ values: JSON.parse(JSON.stringify(_t.contactRows)) }), 1500));
    return realGet.apply(this, arguments);
  };
  window.sheetsAppend = function (sh, range, values) { _t.writes.push({ kind: 'append', range, values }); return Promise.resolve(2); };
  window.sheetsUpdate = function (sh, range, values) { _t.writes.push({ kind: 'update', range, values }); return Promise.resolve({}); };
  window.rrVerifiedRowUpdate = function (sh, tab, row, range, values) {
    _t.writes.push({ kind: 'rowupdate', row, range, values });
    if (/Contacts/i.test(String(range)) && values && values[0]) _t.contactRows[row - 2] = values[0].slice();
    return Promise.resolve(true);
  };
  window.vaultPost = function () { return Promise.resolve({ status: 200, listId: '' }); };
  window.rrStoreProduct = () => Promise.resolve({ state: 'ok', name: 'x', price: 50, inStock: true, image: '' });
  window.appConfirm = () => Promise.resolve(true);
  window.open = function (u) { _t.opened.push(String(u)); return null; };
})();`;

const BUTTONS = () => [...document.querySelectorAll('#gift-body [data-gift-from]')].map(b => ({
  id: b.getAttribute('data-gift-from'), text: b.textContent.replace(/\s+/g, ' ').trim(), noweb: !!b.querySelector('[data-gift-from-noweb]') }));

async function scenario(browser, plants) {
  const { ctx, pg, errs } = await world(browser, 'wide', plants);
  const out = { errs };
  await pg.evaluate(STAND_INS());
  await show(pg, 'upgrade');
  await pg.evaluate(() => rrGiftOpen()); await pg.waitForTimeout(450);
  out.first = await pg.evaluate(BUTTONS);
  out.more = await pg.evaluate(() => !!document.querySelector('#gift-body [data-gift-from-more]'));
  out.counts = await pg.evaluate(() => (typeof window._ctPurchaseCounts === 'function') ? window._ctPurchaseCounts() : null);
  out.words = await pg.evaluate(() => RR_GIFT.words);
  await pg.evaluate(() => { const b = document.querySelector('#gift-body [data-gift-from-more]'); if (b) b.click(); }); await pg.waitForTimeout(150);
  out.all = await pg.evaluate(BUTTONS);
  // "more…" lasts one opening: closed and opened again, six again
  await pg.evaluate(() => { rrGiftClose(); return rrGiftOpen(); }); await pg.waitForTimeout(450);
  out.reopened = await pg.evaluate(BUTTONS);
  // E — E-Z Catch
  const before = await pg.evaluate(() => state.contactsData.length);
  await pg.evaluate(() => { const b = document.querySelector('#gift-body [data-gift-from="CT-EZ"]'); if (b) b.click(); }); await pg.waitForTimeout(250);
  out.ez = await pg.evaluate(() => {
    const m = document.getElementById('ct-modal');
    const q = id => m ? m.querySelector('#' + id) : null;
    return { open: !!m, title: m ? (m.textContent.indexOf('Edit Contact') >= 0) : false, biz: (q('ct-f-biz') || {}).value, web: (q('ct-f-web') || {}).value,
             pref: !!(q('ct-f-pref') || {}).checked, tip: !!document.getElementById('gift-need-web'), contacts: state.contactsData.length,
             writes: _t.writes.length };
  });
  out.ez.before = before;
  // he presses the REAL Save: Contacts writes the row, closes the editor, then reads Contacts again (1.5 s)
  const w0 = await pg.evaluate(() => _t.writes.length);
  await pg.evaluate(() => { const b = document.querySelector('#ct-modal #ct-save'); if (b) b.click(); });
  await pg.waitForTimeout(3000);
  out.saveWrite = await pg.evaluate(n => { const w = _t.writes.slice(n).filter(x => x.kind === 'rowupdate'); return w.map(x => ({ row: x.row, q: x.values && x.values[0] && x.values[0][16] })); }, w0);
  out.saved = await pg.evaluate(() => {
    const chips = [...document.querySelectorAll('#gift-body .gift-chip')].map(x => x.textContent.trim());
    const card = document.querySelector('[data-gift-key="LINK-H1|"]');
    const find = card ? [...card.querySelectorAll('button')].find(b => /Find it at E-Z Catch/.test(b.textContent)) : null;
    return { chips, stillOffered: !!document.querySelector('#gift-body [data-gift-from="CT-EZ"]'), find: !!find };
  });
  await pg.evaluate(() => { const card = document.querySelector('[data-gift-key="LINK-H1|"]'); const b = card && [...card.querySelectorAll('button')].find(x => /Find it at E-Z Catch/.test(x.textContent)); if (b) b.click(); });
  await pg.waitForTimeout(150);
  out.findUrl = await pg.evaluate(() => decodeURIComponent(_t.opened.slice(-1)[0] || ''));
  // W — Dave's Trains (no website) and Trainz (no website, a known store)
  await pg.evaluate(() => { const b = document.querySelector('#gift-body [data-gift-from="CT-DAVE"]'); if (b) b.click(); }); await pg.waitForTimeout(250);
  out.dave = await pg.evaluate(() => {
    const m = document.getElementById('ct-modal'); const web = m && m.querySelector('#ct-f-web');
    return { biz: (m && (m.querySelector('#ct-f-biz') || {}).value), web: web ? web.value : null, marked: !!(web && web.getAttribute('data-gift-need-web')),
             focused: document.activeElement === web, tip: (document.getElementById('gift-need-web') || {}).textContent || '',
             pref: !!(m && (m.querySelector('#ct-f-pref') || {}).checked) };
  });
  await pg.evaluate(() => window._ctClose('ct-modal')); await pg.waitForTimeout(700);
  const w1 = await pg.evaluate(() => _t.writes.length);
  await pg.evaluate(() => { const b = document.querySelector('#gift-body [data-gift-from="CT-TZ"]'); if (b) b.click(); }); await pg.waitForTimeout(250);
  out.tz = await pg.evaluate(n => {
    const m = document.getElementById('ct-modal'); const web = m && m.querySelector('#ct-f-web');
    return { web: web ? web.value : null, tip: (document.getElementById('gift-need-web') || {}).textContent || '', writes: _t.writes.length - n };
  }, w1);
  await ctx.close();
  return out;
}

(async function main() {
  const exC = '/opt/pw-browsers/chromium';   // the browser path every suite passes (browser_launch_path_tests)
  const browser = await pw.chromium.launch(fs.existsSync(exC) ? { executablePath: exC } : {});
  try {
    const o = await scenario(browser, {});
    const W = o.words || {};
    const label = (name, n) => (W.fromButton || '').split('{n}').join(String(n)).split('{name}').join(name);

    section('S — the places he has bought from');
    ok('S1 six offered, most items first: E-Z Catch 12, Dave\'s Trains 3, Trainz 2, then Shop A, B, C (by name)',
      JSON.stringify(o.first.map(b => b.id)) === JSON.stringify(['CT-EZ', 'CT-DAVE', 'CT-TZ', 'CT-A', 'CT-B', 'CT-C']), o.first);
    ok('S1b a name with $\' in it keeps its words: "+ Shop $\' A · bought 1 here"', o.first[3] && o.first[3].text === label("Shop $' A", 1) && o.first[3].text === "+ Shop $' A · bought 1 here", o.first[3]);
    ok('S2 the button reads "+ E-Z Catch · bought 12 here"', o.first[0] && o.first[0].text === label('E-Z Catch', 12) && /^\+ E-Z Catch · bought 12 here$/.test(o.first[0].text), o.first[0]);
    ok('S3 a place with no website says so on its button; one with a website does not',
      o.first[1] && o.first[1].noweb && o.first[2] && o.first[2].noweb && !o.first[0].noweb && !o.first[3].noweb, o.first);
    ok('S4 "more…" shows the rest (Shop D, Shop E)', o.more && JSON.stringify(o.all.map(b => b.id)) === JSON.stringify(['CT-EZ', 'CT-DAVE', 'CT-TZ', 'CT-A', 'CT-B', 'CT-C', 'CT-D', 'CT-E']), o.all);
    ok('S4b "more…" lasts one opening: opened again, six again', o.reopened.length === 6, o.reopened);
    ok('S5 never a contact he never bought from, never one that is already a store', !o.all.some(b => b.id === 'CT-NEVER' || b.id === 'CT-STORE'), o.all);
    ok('S6 the count is Contacts\' own count (owned items only — the not-owned one is not counted)',
      o.counts && o.counts['CT-EZ'] === 12 && o.first[0] && o.first[0].text.indexOf(' ' + o.counts['CT-EZ'] + ' ') >= 0, o.counts);

    section('E — one tap makes it a store');
    ok('E1 the tap opens E-Z Catch\'s OWN contact (Edit Contact, its name in the box, no new contact)',
      o.ez.open && o.ez.title && o.ez.biz === 'E-Z Catch' && o.ez.contacts === o.ez.before, o.ez);
    ok('E2 Preferred vendor is ticked in the editor; its website is left as it is; no "add their website" line', o.ez.pref && o.ez.web === 'https://www.ezcatch.example/' && !o.ez.tip, o.ez);
    ok('E3 the tap saves nothing by itself', o.ez.writes === 0, o.ez.writes);
    ok('E3b the REAL Save writes E-Z Catch\'s own row (2) with Preferred vendor "Yes" (column Q)', o.saveWrite.length === 1 && o.saveWrite[0].row === 2 && o.saveWrite[0].q === 'Yes', o.saveWrite);
    ok('E4 saved on a slow line (Contacts read 1.5 s): E-Z Catch is under My stores and no longer offered', o.saved.chips.indexOf('E-Z Catch') >= 0 && !o.saved.stillOffered, o.saved);
    ok('E5 the ticked item gets "Find it at E-Z Catch", which searches E-Z Catch\'s site', o.saved.find && /site:ezcatch\.example/.test(o.findUrl), { saved: o.saved, url: o.findUrl });

    section('W — no website: never guessed');
    ok('W1 Dave\'s Trains (box says "n/a" — not a web address) opens with that box marked and focused, his words left as they are', o.dave.biz === "Dave's Trains" && o.dave.web === 'n/a' && o.dave.marked && o.dave.focused, o.dave);
    ok('W2 …and the line "' + (W.needWeb || '') + '"', !!W.needWeb && o.dave.tip === W.needWeb && o.dave.pref, o.dave);
    ok('W3 a KNOWN store (Trainz) is offered its own address, trainz.com, with "' + (W.checkWeb || '') + '" — nothing saved', o.tz.web === 'trainz.com' && !!W.checkWeb && o.tz.tip === W.checkWeb && o.tz.writes === 0, o.tz);

    section('Z — the page');
    ok('Z1 no page errors', o.errs.length === 0, o.errs);

    section('P — planted offenders');
    if (plantsOn()) {
      const GIFT = read('gift-list.js');
      const p1 = GIFT.replace("'<div>' + sugg + _fromHtml(have) + '<button", "'<div>' + sugg + '<button");
      const p2 = GIFT.replace('    window._ctOpenEdit(c.row);\n', '    window._ctOpenEdit(null);\n');
      const p3 = GIFT.replace("      if (known && !String(web.value || '').trim()) web.value = known;\n", "      web.value = known || (String(c.business || '').toLowerCase().replace(/[^a-z0-9]/g, '') + '.com');\n");
      const p4 = GIFT.replace("try { return (typeof window._ctPurchaseCounts === 'function') ? (window._ctPurchaseCounts() || {}) : {}; } catch (e) { return {}; }",
        "var n = {}; Object.values(state.personalData || {}).forEach(function (pd) { if (pd && pd.purchasedFrom) n[pd.purchasedFrom] = (n[pd.purchasedFrom] || 0) + 1; }); return n;");
      const p5 = GIFT.replace('          if (state.contactsData !== was) { clearInterval(t); _paint(); }\n', '');
      const p6 = GIFT.replace("var pref = document.querySelector('#ct-modal #ct-f-pref');", "var pref = document.getElementById('ct-f-pref');");
      const p7 = GIFT.replace("_W('fromButton').split('{n}').join(String(s.n)).split('{name}').join(s.name)", "_W('fromButton').replace('{name}', s.name).replace('{n}', String(s.n))");
      const p8 = GIFT.replace("if (typeof vd === 'function' ? vd(web.value) : String(web.value || '').trim()) return;", "if (String(web.value || '').trim()) return;");
      const p9 = GIFT.replace('    _fromAll = false;   // "more…" lasts for one opening of the list\n', '');
      ok('P0 the nine plants each change gift-list.js', [p1, p2, p3, p4, p5, p6, p7, p8, p9].every(p => p !== GIFT));
      const r1 = await scenario(browser, { files: { 'gift-list.js': p1 } });
      ok('P1 the suggestions missing → S1 goes red', r1.first.length === 0, r1.first);
      const r2 = await scenario(browser, { files: { 'gift-list.js': p2 } });
      ok('P2 a new blank contact instead of his own → E1 goes red', !(r2.ez.biz === 'E-Z Catch' && r2.ez.title), r2.ez);
      const r3 = await scenario(browser, { files: { 'gift-list.js': p3 } });
      ok('P3 a guessed web address → W1 goes red', r3.dave.web !== '', r3.dave);
      const r4 = await scenario(browser, { files: { 'gift-list.js': p4 } });
      ok('P4 a second, separate counter (counts the not-owned item) → S6 goes red', !(r4.first[0] && r4.first[0].text.indexOf(' 12 ') >= 0), r4.first[0]);
      const r5 = await scenario(browser, { files: { 'gift-list.js': p5 } });
      ok('P5 no repaint when the slow Contacts read arrives → E4 goes red', !(r5.saved.chips.indexOf('E-Z Catch') >= 0 && !r5.saved.stillOffered), r5.saved);
      const r6 = await scenario(browser, { files: { 'gift-list.js': p6 } });
      ok('P6 the tick put on the Contacts page\'s chip (same id) → E2 goes red', !r6.ez.pref, r6.ez);
      const r7 = await scenario(browser, { files: { 'gift-list.js': p7 } });
      ok('P7 .replace with a $\' name → S1b goes red', !(r7.first[3] && r7.first[3].text === "+ Shop $' A · bought 1 here"), r7.first[3]);
      const r8 = await scenario(browser, { files: { 'gift-list.js': p8 } });
      ok('P8 "n/a" taken as a website → W1 goes red', !r8.dave.marked, r8.dave);
      const r9 = await scenario(browser, { files: { 'gift-list.js': p9 } });
      ok('P9 "more…" never reset → S4b goes red', r9.reopened.length !== 6, r9.reopened.length);
    } else plantsSkipped(10);
  } catch (e) {
    fail++; console.log('  FAIL  crashed: ' + (e && e.stack || e));
  } finally {
    await browser.close();
  }
  console.log('\n' + pass + ' passed, ' + fail + ' failed  (giftbought_tests)');
  process.exit(fail ? 1 : 0);
})();
