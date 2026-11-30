#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// THE PICTURE ADDED FIRST CAN BE EDITED ON A PHONE — 2026-11-29 (phonepicedit)
// (real Chromium, the REAL app)
//
// [stated] Brad 2026-11-29 16:13 CT, on his own Android phone: "i added a
// picture and now i can't edit it". Customer Bob (bobbers800@) the same day:
// he adds every car with "Add a picture first" on his phone, then has to open
// the item page afterwards to crop. The Your picture box (Change / ✂ Crop /
// Remove / Read) was drawn only beside a WIDE Add screen; on a phone the header
// thumbnail only showed the picture big and "✓ Picture added" only picked a new
// one. PLAN_2026-11-29_PHONE_PICTURE_EDIT.md; [stated] Brad 16:17 CT "yes",
// 16:21 CT "go".
//
//   A  phone: no side box; "✓ Picture added" opens the card — the picture,
//      Change · Crop · Remove, Read picture, the auto-read tick, and Close.
//   B  Crop in the card opens the app's crop tool ("Crop your picture"); the
//      cropped picture REPLACES the one added; the card and the header show it.
//   C  Remove in the card: picture gone, card closed, button back to
//      "📷 Add a picture first".
//   D  Change in the card: the card steps aside and the chooser opens.
//   E  Close and device Back close the card; the picture stays.
//   F  phone: a tap on the header thumbnail opens the card too.
//   G  Read picture in the card answers inside the card.
//   H  phone, no picture yet: the button opens the chooser, as before.
//   J  wide computer window: the side box as before; the button (picture set)
//      opens the chooser, the thumbnail shows the picture — no card.
//   S  source: the box's buttons are written ONCE (_wizPicFirstFill), and the
//      card is filled by it.
//   PLANTED offenders (each must turn its section red): the button opening the
//   chooser on a phone; the card on a wide computer; a refresh that forgets the
//   card; a thumbnail without the card branch; a hand-built copy of the box.
// ═══════════════════════════════════════════════════════════════════════════
'use strict';
const fs = require('fs'), path = require('path');
let chromium;
try { chromium = require('playwright').chromium; }
catch (e) { console.log('FAILED  —  phone_picture_edit_tests needs playwright and it is not installed.'); process.exit(1); }
const APP = path.join(__dirname, '..', 'app');
const FIX = path.join(__dirname, 'fixtures');
const PIC = path.join(FIX, 'woodruff_1927690.jpg');
const CROPPER_JS = fs.readFileSync(path.join(FIX, 'cropper-1.6.1.min.js'));
const CROPPER_CSS = fs.readFileSync(path.join(FIX, 'cropper-1.6.1.min.css'));
const read = f => fs.readFileSync(path.join(APP, f), 'utf8');
const PHONE_UA = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Mobile Safari/537.36';
let pass = 0, fail = 0;
function T(n, cond, detail) { console.log((cond ? 'PASS' : 'FAIL') + '  ' + n + (cond ? '' : '  -> ' + String(JSON.stringify(detail)).slice(0, 600))); cond ? pass++ : fail++; }

const ROWS = [
  { itemNum: '275-9388', variation: '1', description: 'Burlington Northern Flatcar with Tractor & Trailer', manufacturer: 'Menards', _era: 'menards', _tab: 'Menards O', itemType: 'Flatcar' },
];

async function boot(browser, o) {
  o = o || {};
  const phone = o.phone !== false;
  const pg = await browser.newPage(phone ? { viewport: { width: 412, height: 880 }, userAgent: PHONE_UA } : { viewport: { width: o.w || 1536, height: o.h || 826 } });
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**', r => {
    const u = r.request().url(), base = u.split('?')[0];
    for (const f of Object.keys(o.files || {})) if (base.endsWith('/app/' + f)) return r.fulfill({ body: o.files[f], contentType: f.endsWith('.css') ? 'text/css' : 'application/javascript' });
    if (/cropperjs/.test(u) && /\.js$/.test(base)) return r.fulfill({ body: CROPPER_JS, contentType: 'application/javascript' });
    if (/cropperjs/.test(u) && /\.css$/.test(base)) return r.fulfill({ body: CROPPER_CSS, contentType: 'text/css' });
    if (u.startsWith('file://')) return r.continue();
    return r.abort();
  });
  await pg.goto('file://' + path.join(APP, 'index.html'), { waitUntil: 'domcontentloaded' });
  await pg.waitForTimeout(900);
  await pg.evaluate(rows => {
    state.masterData = rows.slice(); try { _rebuildMasterIndex(); } catch (e) {}
    state.masterByItemAll = state.masterByItem; state.masterAllRows = rows.slice(); window._allIdxComplete = true;
    state.personalData = {}; state.personalSheetId = 'SID'; accessToken = 'tok';
    try { localStorage.removeItem('rr_picfirst_autoread'); localStorage.removeItem('rr_picfirst_autoread__at'); } catch (e) {}
    window.__reads = 0;
    try { _aiUsageMarkSeen(); } catch (e) {}
    window.Tesseract = { recognize: async () => ({ data: { text: '' } }) };
    window.rrFreeReadBlob = async () => { window.__reads++; return { num: '275-9388', matched: true }; };
    startWizardFor('collection');
  }, ROWS);
  await pg.waitForTimeout(900);
  return { pg, errs };
}
async function addPicture(pg) {
  await pg.click('#wiz-picfirst-btn');
  await pg.waitForSelector('#wiz-picfirst-choose [data-pfc="local"]');
  const [fc] = await Promise.all([pg.waitForEvent('filechooser'), pg.click('#wiz-picfirst-choose [data-pfc="local"]')]);
  await fc.setFiles(PIC);
  await pg.waitForTimeout(700);
}
const card = pg => pg.evaluate(() => {
  const ov = document.getElementById('wiz-picfirst-edit');
  if (!ov) return null;
  const img = ov.querySelector('.wiz-picfirst-img img');
  return {
    acts: [...ov.querySelectorAll('.wiz-picfirst-acts button')].map(b => b.getAttribute('data-pf')).join(','),
    read: !!ov.querySelector('[data-pf="read"]'), auto: !!ov.querySelector('[data-pf="auto"]'),
    close: [...ov.querySelectorAll('button')].some(b => b.textContent.trim() === 'Close'),
    imgW: img ? img.naturalWidth : 0, title: (ov.querySelector('.wiz-picfirst-title') || {}).textContent || '',
  };
});
const btnText = pg => pg.evaluate(() => (document.getElementById('wiz-picfirst-btn') || {}).textContent || '');
// the crop tool, stubbed to hand back a 200×100 picture (B runs the real one first)
const stubCrop = pg => pg.evaluate(() => {
  window._openCropper = function (src, onResult) {
    const c = document.createElement('canvas'); c.width = 200; c.height = 100;
    const x = c.getContext('2d'); x.fillStyle = '#c33'; x.fillRect(0, 0, 200, 100);
    c.toBlob(b => onResult(b), 'image/jpeg', 0.9);
  };
});

async function scenario(browser, files, only) {
  const want = s => !only || only.indexOf(s) >= 0;
  const out = {};
  if (want('A') || want('B') || want('C') || want('D') || want('E') || want('G')) {
    const { pg, errs } = await boot(browser, { files });
    await addPicture(pg);
    out.A = { side: await pg.evaluate(() => !!document.getElementById('wiz-picfirst-panel')), btn: await btnText(pg) };
    await pg.click('#wiz-picfirst-btn'); await pg.waitForTimeout(500);
    out.A.card = await card(pg);
    out.A.chooser = await pg.evaluate(() => !!document.getElementById('wiz-picfirst-choose'));
    if (out.A.card && want('G')) {
      await pg.click('#wiz-picfirst-edit [data-pf="read"]');
      let g = null;
      for (let i = 0; i < 40; i++) { g = await pg.evaluate(() => { const b = document.querySelector('#wiz-picfirst-edit #wiz-picfirst-result'); return b ? { text: b.textContent.replace(/\s+/g, ' ').trim(), items: [...b.querySelectorAll('.wiz-pf-item b')].map(x => x.textContent) } : null; }); if (g && g.items.length) break; await pg.waitForTimeout(150); }
      out.G = g;
    }
    if (out.A.card && want('B')) {
      await pg.click('#wiz-picfirst-edit [data-pf="crop"]'); await pg.waitForTimeout(1000);
      out.B = { real: await pg.evaluate(() => /Crop your picture/.test(document.body.innerText) && !!document.querySelector('.cropper-container')) };
      // drawn ON TOP of the card: what is at the middle of the screen is not the card
      out.B.onTop = await pg.evaluate(() => { const el = document.elementFromPoint(innerWidth / 2, innerHeight / 2); const c = document.getElementById('wiz-picfirst-edit'); return !!el && !!c && !c.contains(el); });
      await pg.evaluate(() => { const c = document.getElementById('_rrCropCancel'); if (c) c.click(); }); await pg.waitForTimeout(500);
      out.B.cardAfterCancel = !!(await card(pg));
      await stubCrop(pg);
      const before = await pg.evaluate(() => { window.__before = wizard.data._idItemPhotoFile; return true; });
      await pg.click('#wiz-picfirst-edit [data-pf="crop"]'); await pg.waitForTimeout(1200);
      Object.assign(out.B, await pg.evaluate(() => {
        const f = wizard.data._idItemPhotoFile, hero = document.querySelector('#wiz-hero-photo img');
        return { replaced: !!f && f !== window.__before, name: f && f.name, picFirst: !!wizard.data._picFirst, heroW: hero ? hero.naturalWidth : 0 };
      }));
      const c2 = await card(pg); out.B.cardImgW = c2 ? c2.imgW : -1;
    }
    if (out.A.card && want('E')) {
      if (!(await card(pg))) { await pg.click('#wiz-picfirst-btn'); await pg.waitForTimeout(400); }
      await pg.click('#wiz-picfirst-edit [data-pfe="close"]'); await pg.waitForTimeout(400);
      out.E = { closeGone: !(await card(pg)), keptAfterClose: await pg.evaluate(() => !!wizard.data._picFirst) };
      await pg.click('#wiz-picfirst-btn'); await pg.waitForTimeout(400);
      out.E.reopened = !!(await card(pg));
      await pg.evaluate(() => history.back()); await pg.waitForTimeout(700);
      out.E.backGone = !(await card(pg));
      out.E.keptAfterBack = await pg.evaluate(() => !!wizard.data._picFirst && !!document.getElementById('wiz-picfirst-btn'));
    }
    if (out.A.card && want('D')) {
      if (!(await card(pg))) { await pg.click('#wiz-picfirst-btn'); await pg.waitForTimeout(400); }
      await pg.click('#wiz-picfirst-edit [data-pf="change"]'); await pg.waitForTimeout(400);
      out.D = { cardGone: !(await card(pg)), chooser: await pg.evaluate(() => !!document.querySelector('#wiz-picfirst-choose [data-pfc="local"]')) };
      await pg.evaluate(() => { const c = document.querySelector('#wiz-picfirst-choose [data-pfc="cancel"]'); if (c) c.click(); }); await pg.waitForTimeout(300);
    }
    if (out.A.card && want('C')) {
      if (!(await card(pg))) { await pg.click('#wiz-picfirst-btn'); await pg.waitForTimeout(400); }
      await pg.click('#wiz-picfirst-edit [data-pf="remove"]'); await pg.waitForTimeout(400);
      out.C = { cardGone: !(await card(pg)), btn: await btnText(pg), picFirst: await pg.evaluate(() => !!wizard.data._picFirst) };
    }
    out.errsA = errs.slice();
    await pg.close();
  }
  if (want('F')) {
    const { pg, errs } = await boot(browser, { files });
    await addPicture(pg);
    await pg.click('#wiz-hero-photo'); await pg.waitForTimeout(500);
    out.F = { card: !!(await card(pg)), viewer: await pg.evaluate(() => !!document.querySelector('.rrpv-back')), errs: errs.slice() };
    if (out.F.card) {
      await pg.click('#wiz-picfirst-edit .wiz-picfirst-img'); await pg.waitForTimeout(500);
      out.F.bigFromCard = await pg.evaluate(() => { const v = document.querySelector('.rrpv-back'); const el = document.elementFromPoint(innerWidth / 2, innerHeight / 2); return !!v && !!el && v.contains(el); });
    }
    await pg.close();
  }
  if (want('K')) {   // an answer tapped in the card's read results: the card steps aside, the number is filled
    const { pg, errs } = await boot(browser, { files });
    await addPicture(pg);
    await pg.click('#wiz-picfirst-btn'); await pg.waitForTimeout(400);
    out.K = { card: !!(await card(pg)) };
    if (out.K.card) {
      // "None of these" only redraws the answers — the card stays (the one exception)
      await pg.evaluate(() => { const b = document.querySelector('#wiz-picfirst-edit #wiz-picfirst-result'); b.innerHTML = '<button type="button" class="wiz-pf-noneof" data-pfr="none">None of these</button>'; });
      await pg.click('#wiz-picfirst-edit [data-pfr="none"]'); await pg.waitForTimeout(400);
      out.K.stayedOnNone = !!(await card(pg));
      if (!out.K.stayedOnNone) { await pg.click('#wiz-picfirst-btn'); await pg.waitForTimeout(400); }   // reopen, so the rest still runs
      await pg.click('#wiz-picfirst-edit [data-pf="read"]');
      for (let i = 0; i < 40; i++) { if (await pg.evaluate(() => !!document.querySelector('#wiz-picfirst-edit .wiz-pf-item'))) break; await pg.waitForTimeout(150); }
      await pg.click('#wiz-picfirst-edit .wiz-pf-item'); await pg.waitForTimeout(900);
      Object.assign(out.K, await pg.evaluate(() => ({ gone: !document.getElementById('wiz-picfirst-edit'), num: wizard.data.itemNum || '', title: (document.getElementById('wizard-title') || {}).textContent || '' })));
    }
    out.K.errs = errs.slice();
    await pg.close();
  }
  if (want('W')) {   // closing the Add screen takes the card down with it
    const { pg } = await boot(browser, { files });
    await addPicture(pg);
    await pg.click('#wiz-picfirst-btn'); await pg.waitForTimeout(400);
    const had = !!(await card(pg));
    await pg.evaluate(() => { try { _doCloseWizard(); } catch (e) { try { closeWizard(); } catch (e2) {} } }); await pg.waitForTimeout(600);
    out.W = { had, gone: !(await card(pg)) };
    await pg.close();
  }
  if (want('R')) {   // "Read it automatically" on: the picture is read when the card opens
    const { pg } = await boot(browser, { files });
    await pg.evaluate(() => { try { _prefSet(RR_PIC_FIRST.autoReadKey, '1'); } catch (e) { localStorage.setItem('rr_picfirst_autoread', '1'); } });
    await addPicture(pg);
    await pg.click('#wiz-picfirst-btn');
    let r = null;
    for (let i = 0; i < 40; i++) { r = await pg.evaluate(() => [...document.querySelectorAll('#wiz-picfirst-edit .wiz-pf-item b')].map(x => x.textContent)); if (r.length) break; await pg.waitForTimeout(150); }
    out.R = { items: r, reads: await pg.evaluate(() => window.__reads) };
    await pg.click('#wiz-picfirst-edit [data-pfe="close"]'); await pg.waitForTimeout(300);
    await pg.click('#wiz-picfirst-btn'); await pg.waitForTimeout(800);
    out.R.readsAfterReopen = await pg.evaluate(() => window.__reads);
    await pg.close();
  }
  if (want('P')) {   // the cropped picture is the one the Photos step gets
    const { pg, errs } = await boot(browser, { files });
    await addPicture(pg);
    await pg.click('#wiz-picfirst-btn'); await pg.waitForTimeout(400);
    await stubCrop(pg);
    await pg.click('#wiz-picfirst-edit [data-pf="crop"]'); await pg.waitForTimeout(1200);
    await pg.click('#wiz-picfirst-edit [data-pfe="close"]'); await pg.waitForTimeout(300);
    await pg.evaluate(async () => {
      const i = [...document.querySelectorAll('#wizard-modal input')].find(e => e.offsetParent !== null && /^e\.g\./.test(e.placeholder || ''));
      i.value = '275-9388'; i.dispatchEvent(new Event('input', { bubbles: true }));
      await new Promise(r => setTimeout(r, 700));
      for (let k = 0; k < 6; k++) {
        if (/photos/i.test((document.getElementById('wizard-title') || {}).textContent || '')) break;
        const w = document.getElementById('pv-worth'); if (w && !w.value) { w.value = '65'; w.dispatchEvent(new Event('input', { bubbles: true })); }
        await wizardNext(); await new Promise(r => setTimeout(r, 700));
      }
    });
    await pg.waitForTimeout(1500);
    out.P = await pg.evaluate(() => {
      const zone = document.querySelector('.photo-drop-zone[data-sid="photosItem"][data-view="RSV"]');
      const img = zone && zone.querySelector('img');
      return { title: (document.getElementById('wizard-title') || {}).textContent || '', slotW: img ? img.naturalWidth : 0, held: (wizard.data._idItemPhotoFile || {}).name || '' };
    });
    out.P.errs = errs.slice();
    await pg.close();
  }
  if (want('N')) {   // a NARROW computer window (no side box room): the card, the same as a phone
    const { pg, errs } = await boot(browser, { files, phone: false, w: 900, h: 800 });
    await addPicture(pg);
    out.N = { side: await pg.evaluate(() => !!document.getElementById('wiz-picfirst-panel')) };
    await pg.click('#wiz-picfirst-btn'); await pg.waitForTimeout(400);
    const c = await card(pg);
    out.N.card = !!c; out.N.acts = c ? c.acts : '';
    // the window is widened with the card open: the side box comes, the card goes (never both)
    await pg.setViewportSize({ width: 1536, height: 826 }); await pg.waitForTimeout(300);
    await pg.evaluate(() => { try { _wizPicFirstSync(); } catch (e) {} }); await pg.waitForTimeout(400);
    out.N.widened = { side: await pg.evaluate(() => !!document.getElementById('wiz-picfirst-panel')), card: !!(await card(pg)) };
    out.N.errs = errs.slice();
    await pg.close();
  }
  if (want('H')) {
    const { pg, errs } = await boot(browser, { files });
    await pg.click('#wiz-picfirst-btn'); await pg.waitForTimeout(400);
    out.H = { chooser: await pg.evaluate(() => !!document.querySelector('#wiz-picfirst-choose [data-pfc="local"]')), card: !!(await card(pg)), errs: errs.slice() };
    await pg.close();
  }
  if (want('J')) {
    const { pg, errs } = await boot(browser, { files, phone: false });
    await addPicture(pg);
    out.J = { side: await pg.evaluate(() => !!document.getElementById('wiz-picfirst-panel')) };
    await pg.click('#wiz-picfirst-btn'); await pg.waitForTimeout(400);
    out.J.chooser = await pg.evaluate(() => !!document.querySelector('#wiz-picfirst-choose [data-pfc="local"]'));
    out.J.cardFromBtn = !!(await card(pg));
    await pg.evaluate(() => { const c = document.querySelector('#wiz-picfirst-choose [data-pfc="cancel"]'); if (c) c.click(); }); await pg.waitForTimeout(300);
    await pg.evaluate(() => { const h = document.getElementById('wiz-hero-photo'); if (h) h.click(); }); await pg.waitForTimeout(500);
    out.J.cardFromThumb = !!(await card(pg));
    out.J.viewer = await pg.evaluate(() => !!document.querySelector('.rrpv-back'));
    out.J.errs = errs.slice();
    await pg.close();
  }
  return out;
}

const okA = r => r.A && !r.A.side && /Picture added/.test(r.A.btn) && r.A.card && r.A.card.acts === 'change,crop,remove' && r.A.card.read && r.A.card.auto && r.A.card.close && r.A.card.imgW > 0 && !r.A.chooser;
const okK = r => r.K && r.K.card && r.K.stayedOnNone && r.K.gone && r.K.num === '275-9388';
const okNW = r => r.N && r.N.widened && r.N.widened.side && !r.N.widened.card;
const okW = r => r.W && r.W.had && r.W.gone;
const okR = r => r.R && r.R.items && r.R.items.indexOf('275-9388') >= 0 && r.R.reads === 1 && r.R.readsAfterReopen === 1;
const okP = r => r.P && /photos/i.test(r.P.title) && r.P.slotW === 200;   // the 200×100 cropped picture, in the Right Side box
const okN = r => r.N && !r.N.side && r.N.card && r.N.acts === 'change,crop,remove';
const okB = r => r.B && r.B.real && r.B.onTop && r.B.cardAfterCancel && r.B.replaced && /-cropped\.jpg$/.test(r.B.name || '') && r.B.picFirst && r.B.cardImgW === 200 && r.B.heroW === 200;
const okC = r => r.C && r.C.cardGone && /Add a picture first/.test(r.C.btn) && !r.C.picFirst;
const okD = r => r.D && r.D.cardGone && r.D.chooser;
const okE = r => r.E && r.E.closeGone && r.E.keptAfterClose && r.E.reopened && r.E.backGone && r.E.keptAfterBack;
const okF = r => r.F && r.F.card && !r.F.viewer && r.F.bigFromCard;
const okG = r => r.G && r.G.items.indexOf('275-9388') >= 0;
const okH = r => r.H && r.H.chooser && !r.H.card;
const okJ = r => r.J && r.J.side && r.J.chooser && !r.J.cardFromBtn && !r.J.cardFromThumb && r.J.viewer;
const SRC = wz => {
  const crop = (wz.match(/data-pf="crop">/g) || []).length;   // the button markup (not its querySelector)
  const fn = (wz.match(/function _wizPicFirstCardSync\(\)[\s\S]*?\n}\n/) || [''])[0];
  return { crop, fills: /_wizPicFirstFill\(body, f\)/.test(fn), cardHtml: /wiz-picfirst-acts/.test(fn) };
};
const okS = s => s.crop === 1 && s.fills && !s.cardHtml;

(async function () {
  const browser = await chromium.launch(fs.existsSync('/opt/pw-browsers/chromium') ? { executablePath: '/opt/pw-browsers/chromium' } : {});
  try {
    const r = await scenario(browser, null, null);
    T('A phone: no side box beside the Add screen', r.A && !r.A.side, r.A);
    T('A phone: the button reads "✓ Picture added"', r.A && /Picture added/.test(r.A.btn), r.A);
    T('A phone: tapping it opens the Your picture card (not the chooser)', r.A && r.A.card && !r.A.chooser, r.A);
    T('A the card holds the picture, Change · Crop · Remove, Read picture, the auto-read tick and Close', okA(r), r.A);
    T('B Crop in the card opens the app\'s crop tool ("Crop your picture"); Cancel keeps the card', r.B && r.B.real && r.B.cardAfterCancel, r.B);
    T('B …and the crop tool is drawn ON TOP of the card', r.B && r.B.onTop, r.B);
    T('B the cropped picture REPLACES the one added, and still goes in first', r.B && r.B.replaced && /-cropped\.jpg$/.test(r.B.name || '') && r.B.picFirst, r.B);
    T('B the card and the header thumbnail show the cropped picture', r.B && r.B.cardImgW === 200 && r.B.heroW === 200, r.B);
    T('G Read picture in the card answers inside the card', okG(r), r.G);
    T('E Close closes the card and keeps the picture', r.E && r.E.closeGone && r.E.keptAfterClose, r.E);
    T('E device Back closes the card and keeps the picture (the Add screen stays)', r.E && r.E.reopened && r.E.backGone && r.E.keptAfterBack, r.E);
    T('D Change: the card steps aside and the chooser opens', okD(r), r.D);
    T('C Remove: picture gone, card closed, button back to "📷 Add a picture first"', okC(r), r.C);
    T('A–G page errors', (r.errsA || []).length === 0, r.errsA);
    T('F phone: a tap on the header thumbnail opens the card (not just the big view)', okF(r), r.F);
    T('F …and a tap on the picture in the card still shows it full size, on top of the card', r.F && r.F.bigFromCard, r.F);
    T('K an answer tapped in the card\'s read results: the card steps aside and the number is filled', okK(r), r.K);
    T('W closing the Add screen takes the card down with it', okW(r), r.W);
    T('R "Read it automatically" on: the picture is read when the card opens — once, not again on reopening', okR(r), r.R);
    T('P the cropped picture is the one the Photos step gets', okP(r), r.P);
    T('N a narrow computer window: no side box, the card instead', okN(r), r.N);
    T('N …widened with the card open: the side box comes and the card goes (never both)', okNW(r), r.N);
    T('K "None of these" keeps the card open (it only redraws the answers)', r.K && r.K.stayedOnNone, r.K);
    T('K/P/N page errors', [].concat((r.K || {}).errs || [], (r.P || {}).errs || [], (r.N || {}).errs || []).length === 0, [r.K && r.K.errs, r.P && r.P.errs, r.N && r.N.errs]);
    T('H phone, no picture yet: the button opens the chooser, as before', okH(r), r.H);
    T('J wide computer: the side box as before', r.J && r.J.side, r.J);
    T('J wide computer: the button (picture set) opens the chooser; the thumbnail shows the picture; no card', okJ(r), r.J);
    T('F/H/J page errors', [].concat((r.F || {}).errs || [], (r.H || {}).errs || [], (r.J || {}).errs || []).length === 0, [r.F, r.H, r.J]);
    const wz = read('wizard.js');
    const s = SRC(wz);
    T('S the box\'s buttons are written ONCE (_wizPicFirstFill), and the card is filled by it', okS(s), s);

    // ── PLANTED offenders ──
    const plant = async (name, from, to, only, ok) => {
      const bad = wz.replace(from, to);
      if (bad === wz) { T('PLANTED ' + name + ': could plant', false, 'anchor not found'); return; }
      const rr = await scenario(browser, { 'wizard.js': bad }, only);
      T('PLANTED ' + name + ' → its check goes red', !ok(rr), rr);
    };
    await plant('the button opens the chooser on a phone too',
      "b.onclick = function () { if (_wizPicFirstHas() && !_wizPicFirstRoomy()) _wizPicFirstCard(); else _wizPicFirstChoose(); };",
      "b.onclick = function () { _wizPicFirstChoose(); };", ['A'], okA);
    await plant('the card opens on a wide computer',
      "b.onclick = function () { if (_wizPicFirstHas() && !_wizPicFirstRoomy()) _wizPicFirstCard(); else _wizPicFirstChoose(); };",
      "b.onclick = function () { if (_wizPicFirstHas()) _wizPicFirstCard(); else _wizPicFirstChoose(); };", ['J'], okJ);
    await plant('the refresh forgets the card (Remove leaves it open)',
      "  _wizPicFirstCardSync();   // 2026-11-29 (phonepicedit)", "  // (planted)", ['C'], okC);
    await plant('the thumbnail without the card branch',
      "    else if (typeof _wizPicFirstFile === 'function' && _wizPicFirstFile() && !_wizPicFirstRoomy()) _wizPicFirstCard();\n",
      '', ['F'], okF);
    await plant('an answer tapped in the card leaves the card covering the Add screen',
      "    if (b && b.getAttribute('data-pfr') !== 'none') close();\n", '', ['K'], okK);
    await plant('the side box and the card up together after widening',
      "  if (roomy) { var _ce = document.getElementById('wiz-picfirst-edit'); if (_ce) _ce.remove(); }\n", '', ['N'], okNW);
    await plant('the card closes on "None of these" too',
      "    if (b && b.getAttribute('data-pfr') !== 'none') close();\n", "    if (b) close();\n", ['K'], okK);
    await plant('closing the Add screen leaves the card behind',
      "  try { var _pfe = document.getElementById('wiz-picfirst-edit'); if (_pfe) _pfe.remove(); } catch (ePF) {}", '', ['W'], okW);
    await plant('the card never starts the automatic read',
      "  if (_wizPicAutoReadOn() && (_wizPicRead.file !== f || (!_wizPicRead.res && !_wizPicRead.busy))) _wizPicFirstRead();\n", '', ['R'], okR);
    {
      const from = '  _wizPicFirstFill(body, f);\n';
      const to = "  body.innerHTML = '<div class=\"wiz-picfirst-img\"><img alt=\"\"></div><div class=\"wiz-picfirst-acts\"><button type=\"button\" data-pf=\"change\">Change</button><button type=\"button\" data-pf=\"crop\">Crop</button><button type=\"button\" data-pf=\"remove\">Remove</button></div>';\n";
      const bad = wz.replace(from, to);
      if (bad === wz) T('PLANTED a hand-built copy of the box in the card: could plant', false);
      else {
        T('PLANTED a hand-built copy of the box in the card → S goes red', !okS(SRC(bad)), SRC(bad));
        const rr = await scenario(browser, { 'wizard.js': bad }, ['A', 'B']);
        T('PLANTED a hand-built copy of the box in the card → A/B go red', !(okA(rr) && okB(rr)), rr);
      }
    }
  } catch (e) {
    T('the suite ran to the end', false, String(e && e.stack || e).slice(0, 600));
  } finally {
    await browser.close();
  }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
