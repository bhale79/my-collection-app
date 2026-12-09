#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// THE PHOTO'S ✂ AND ⋯ ON ITS CORNER — 2026-12-08 itempagetidy  (real Chromium,
// the REAL _buildPhotoGallery in app-collection.js, phone and computer widths)
//
// Brad 15:39 CT (No. 53 on his phone): "the crop delete and to inbox button are
// too big. the crop should be small and to the top right of the picture. the
// delete, to inbox, and alot of the other buttons need to be in a drop down"
// → 15:47 CT "yes" to the picture. Supersedes v0.9.1976 (three worded buttons
// in a row ABOVE the picture — this file replaces photo_tools_above_1976_tests).
//
//   B1  only two buttons show on the gallery: a small ✂ and a ⋯
//   B2  both sit ON the picture's top-right corner (inside the picture box,
//       within 24 px of its top and right edges)
//   B3  small: each at most 44 px (computer 36, phone 40) and at least 36
//   B4  ⋯ opens a menu: Move to Photo Inbox · Open Drive folder · Delete photo,
//       Delete last and in the danger colour, with a visible "Close"
//   B5  a tap outside the menu does NOT close it; Close does; Back (Escape) does
//   B6  the lines act on the photo SHOWN LARGE — ✂ on photo 1, then after
//       tapping thumbnail 2, Delete and Move to Photo Inbox on photo 2; picking
//       a line closes the menu and puts the button back in its hidden pool
//   B7  the page's own photo card: its "Open Drive Folder ↗" link is hidden (it is
//       in ⋯ now); a member gallery elsewhere does not hide another card's link; the
//       link comes back once the gallery has no photos (review 2026-12-08)
//   B8  no page errors
//   B9  while the photo saves, the "↻ Updating…" badge does not cover ✂ and ⋯ —
//       the icons step down under it (review 2026-12-08)
//   B10 device Back closes the ⋯ menu
//   X1  PLANTED: the v0.9.1976 gallery (worded buttons above the picture) → B1/B2 fail
// ═══════════════════════════════════════════════════════════════════════════
const { plantsOn, plantsSkipped } = require('./lib/plants');
const fs = require('fs'), path = require('path');
let chromium;
try { chromium = require('playwright').chromium; }
catch (e) { console.log('FAILED  —  photo_tools_corner_tests needs playwright and it is not installed.'); process.exit(1); }
const APP = path.join(__dirname, '..', 'app');
let pass = 0, fail = 0;
function T(n, cond, detail) { console.log((cond ? 'PASS' : 'FAIL') + '  ' + n + (cond ? '' : '  -> ' + JSON.stringify(detail).slice(0, 600))); cond ? pass++ : fail++; }

const COLL = fs.readFileSync(path.join(APP, 'app-collection.js'), 'utf8');
// the v0.9.1976 gallery: three worded buttons in a row above the picture
function plantOld(src) {
  const a = src.indexOf('  var photoTools = document.createElement(\'div\');');
  const b = src.indexOf('  galBody.appendChild(heroWrap);\n', a);
  if (a < 0 || b < 0) throw new Error('planted X1: the block moved; update this test');
  const old = [
    "  var photoTools = document.createElement('div'); photoTools.style.cssText = 'display:flex;gap:6px;margin-bottom:6px';",
    "  var inboxBtn = document.createElement('button'); inboxBtn.textContent = 'To Inbox'; inboxBtn.title = 'Move to Photo Inbox';",
    "  var delBtn = document.createElement('button'); delBtn.textContent = 'Delete'; delBtn.title = 'Delete photo';",
    "  var editBtn = document.createElement('button'); editBtn.textContent = 'Crop'; editBtn.title = 'Crop or rotate this photo';",
    "  photoTools.appendChild(inboxBtn); photoTools.appendChild(delBtn); photoTools.appendChild(editBtn);",
    "  var folderA = null;",
    "  galBody.appendChild(photoTools);",
    "  heroWrap.appendChild(heroLink);",
    "",
  ].join('\n');
  return src.slice(0, a) + old + src.slice(b);
}

async function run(browser, width, collSrc) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, hasTouch: width < 640 });
  const pg = await ctx.newPage();
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**', r => {
    const u = r.request().url(), base = u.split('?')[0];
    if (!u.startsWith('file://')) return r.abort();
    if (base.endsWith('/app/app-collection.js') && collSrc) return r.fulfill({ body: collSrc, contentType: 'application/javascript' });
    return r.continue();
  });
  await pg.goto('file://' + path.join(APP, 'index.html'), { waitUntil: 'domcontentloaded' });
  await pg.waitForTimeout(800);
  const out = await pg.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 1200; c.height = 300;
    const g = c.getContext('2d'); g.fillStyle = '#334'; g.fillRect(0, 0, 1200, 300);
    const pic = c.toDataURL('image/png');
    window.loadDriveThumb = function (id, img) { img.src = pic; return true; };
    window.__calls = [];
    window._detailPhotoEdit = function (id) { window.__calls.push(['crop', id]); };
    window._deleteCollectionPhoto = function (id) { window.__calls.push(['delete', id]); };
    window._rrPhotoBackToInbox = function (id) { window.__calls.push(['inbox', id]); };
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    const stage = document.createElement('div');
    stage.id = 'stage'; stage.style.cssText = 'position:fixed;top:0;left:0;right:0;padding:16px;background:#fff;z-index:9000';
    stage.innerHTML = '<div id="card1"><a class="rr-photo-folder-link" href="#">Open Drive Folder ↗</a><div id="item-detail-photos"></div></div>'
      + '<div id="card2"><a class="rr-photo-folder-link" href="#">Open Drive Folder ↗</a><div id="grp-photos-0"></div></div>';
    document.body.appendChild(stage);
    _buildPhotoGallery(stage.querySelector('#grp-photos-0'), [{ id: 'PHOTO9', name: 'Lionel 2343 ID9 RSV.jpg' }], { folderLink: 'https://drive.google.com/drive/folders/G' });
    stage.querySelector('#card2').style.display = 'none';
    _buildPhotoGallery(stage.querySelector('#item-detail-photos'), [
      { id: 'PHOTO1', name: 'Lionel 53 ID418 RSV.jpg' },
      { id: 'PHOTO2', name: 'Lionel 53 ID418 LSV.jpg' },
    ], { folderLink: 'https://drive.google.com/drive/folders/F' });
    await new Promise(r => setTimeout(r, 400));
    const hero = stage.querySelector('img[id$="-hero"]');
    const box = (hero.closest('a') || hero).getBoundingClientRect();
    const vis = el => { if (!el) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
    const shown = Array.from(stage.querySelectorAll('button')).filter(vis);
    const geo = shown.map(b => { const r = b.getBoundingClientRect(); return { title: b.title, text: b.textContent.trim(), top: r.top, right: r.right, w: r.width, h: r.height }; });
    const folderHidden = !vis(stage.querySelector('#card1 .rr-photo-folder-link'));
    stage.querySelector('#card2').style.display = '';
    const otherCardLinkShown = vis(stage.querySelector('#card2 .rr-photo-folder-link'));
    stage.querySelector('#card2').style.display = 'none';
    const crop = stage.querySelector('#card1 .rr-photo-crop'), more = stage.querySelector('#card1 .rr-photo-more');
    const res = { box: { top: box.top, right: box.right, left: box.left, bottom: box.bottom }, geo, folderHidden, otherCardLinkShown, hasNew: !!(crop && more) };
    if (!res.hasNew) return res;
    crop.click();
    more.click();
    const menu = document.querySelector('#rr-act-menu .rr-act-menu');
    res.menuLines = menu ? Array.from(menu.querySelectorAll('.rr-act-line')).map(l => ({ text: l.textContent.trim(), danger: l.classList.contains('rr-act-danger'), color: getComputedStyle(l).color, vis: vis(l) })) : null;
    res.dangerVar = getComputedStyle(document.documentElement).getPropertyValue('--t-danger').trim();
    const close = menu && menu.querySelector('.rr-act-close');
    res.closeVisible = vis(close) && /Close/.test(close.textContent);
    // B5: a tap outside does nothing
    document.getElementById('rr-act-menu').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    res.openAfterOutside = !!document.getElementById('rr-act-menu');
    close.click();
    res.goneAfterClose = !document.getElementById('rr-act-menu');
    more.click();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    res.goneAfterEsc = !document.getElementById('rr-act-menu');
    // B6: thumbnail 2, then Delete and Move to Photo Inbox from the menu
    const thumbs = Array.from(stage.querySelectorAll('div[title]')).filter(d => /LSV/.test(d.title));
    if (thumbs[0]) thumbs[0].click();
    const pick = (re) => { more.click(); const m = document.querySelector('#rr-act-menu'); const l = m && Array.from(m.querySelectorAll('.rr-act-line')).find(x => re.test(x.textContent)); if (l) l.click(); return { closed: !document.getElementById('rr-act-menu'), backHome: !!(l && l.closest('.rr-act-pool[hidden]')), styleBack: !!(l && !l.classList.contains('rr-act-line')) }; };
    res.pickDel = pick(/Delete/);
    res.pickInbox = pick(/Inbox/);
    res.calls = window.__calls;
    // B9: the busy badge where photo-crop.js puts it (the picture's offsetParent)
    const badge = document.createElement('div'); badge.className = 'rr-photo-updating'; badge.textContent = '\u21bb Updating\u2026';
    badge.style.top = '6px'; badge.style.left = (hero.offsetParent.clientWidth - 6) + 'px';
    hero.offsetParent.appendChild(badge);
    await new Promise(r => setTimeout(r, 50));
    const br = badge.getBoundingClientRect(), tr = more.parentElement.getBoundingClientRect();
    res.badge = { badgeBottom: br.bottom, toolsTop: tr.top, clear: tr.top >= br.bottom - 0.5 || tr.right < br.left || tr.left > br.right };
    badge.remove();
    // B10: device Back closes the ⋯ menu
    more.click(); await new Promise(r => setTimeout(r, 60));
    const opened = !!document.getElementById('rr-act-menu');
    history.back(); await new Promise(r => setTimeout(r, 500));
    res.back = { opened, gone: !document.getElementById('rr-act-menu') };
    // B7c: the gallery loses its photos → the card's link comes back
    stage.querySelector('#item-detail-photos').innerHTML = '<div>No photos in folder</div>';
    res.folderBack = vis(stage.querySelector('#card1 .rr-photo-folder-link'));
    return res;
  });
  out.errs = errs;
  await ctx.close();
  return out;
}

(async () => {
  const ex = '/opt/pw-browsers/chromium';
  const browser = await chromium.launch(fs.existsSync(ex) ? { executablePath: ex } : {});
  for (const [name, width] of [['phone', 390], ['computer', 1300]]) {
    const r = await run(browser, width, null);
    const b1 = r.geo.length === 2 && r.geo.some(g => g.text === '✂') && r.geo.some(g => g.text === '⋯');
    T(name + ' B1 only ✂ and ⋯ show on the gallery', b1, r.geo);
    T(name + ' B2 both on the picture\'s top-right corner', b1 && r.geo.every(g => g.top >= r.box.top && g.top - r.box.top <= 24 && g.right <= r.box.right + 0.5 && r.box.right - g.right <= 70), { box: r.box, geo: r.geo });
    T(name + ' B3 small (36–44 px)', r.geo.length === 2 && r.geo.every(g => g.w >= 35.5 && g.w <= 44.5 && g.h >= 35.5 && g.h <= 44.5), r.geo.map(g => [g.w, g.h]));
    const L = r.menuLines || [];
    T(name + ' B4 ⋯ menu: Move to Photo Inbox · Open Drive folder · Delete photo (last, danger), Close shown',
      L.length === 3 && /Move to Photo Inbox/.test(L[0].text) && /Open Drive folder/.test(L[1].text) && /Delete photo/.test(L[2].text)
      && L[2].danger && !L[0].danger && L.every(l => l.vis) && r.closeVisible, { L, close: r.closeVisible });
    T(name + ' B5 outside tap keeps it open; Close and Escape close it', r.openAfterOutside && r.goneAfterClose && r.goneAfterEsc, [r.openAfterOutside, r.goneAfterClose, r.goneAfterEsc]);
    T(name + ' B6 the lines act on the photo shown large; picking closes and puts the button back',
      JSON.stringify(r.calls) === JSON.stringify([['crop', 'PHOTO1'], ['delete', 'PHOTO2'], ['inbox', 'PHOTO2']])
      && r.pickDel.closed && r.pickDel.backHome && r.pickDel.styleBack && r.pickInbox.closed && r.pickInbox.backHome, { calls: r.calls, d: r.pickDel, i: r.pickInbox });
    T(name + ' B7 the page\'s own card hides its Open Drive Folder link; another card keeps its own; it comes back with no photos',
      r.folderHidden && r.otherCardLinkShown && r.folderBack, [r.folderHidden, r.otherCardLinkShown, r.folderBack]);
    T(name + ' B9 the Updating badge does not cover ✂ and ⋯', !!(r.badge && r.badge.clear), r.badge);
    T(name + ' B10 device Back closes the ⋯ menu', !!(r.back && r.back.opened && r.back.gone), r.back);
    T(name + ' B8 no page errors', r.errs.length === 0, r.errs);
  }
  if (plantsOn()) {
  const old = await run(browser, 390, plantOld(COLL));
  const oldB1 = old.geo.length === 2 && old.geo.some(g => g.text === '✂') && old.geo.some(g => g.text === '⋯');
  T('X1 PLANTED the v0.9.1976 gallery: B1 fails (three worded buttons above the picture)', !oldB1 && old.geo.length >= 3 && old.geo.every(g => g.top < old.box.top), { geo: old.geo, box: old.box });
  const noStep = COLL.replace("photoTools.className = 'rr-photo-tools';", "photoTools.className = 'rr-photo-tools'; photoTools.style.setProperty('top', '8px', 'important');");
  if (noStep === COLL) throw new Error('planted X2: the line moved; update this test');
  const x2 = await run(browser, 1300, noStep);
  T('X2 PLANTED icons that never step down: B9 fails', !!(x2.badge && !x2.badge.clear), x2.badge);
  } else plantsSkipped(2);

  await browser.close();
  console.log('\nphoto_tools_corner_tests: ' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAIL  crashed: ' + e.message); process.exit(1); });
