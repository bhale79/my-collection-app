#!/usr/bin/env node
// ══════════════════════════════════════════════════════════════════════════
// "HAS PHOTOS" WORDS ask the folder (hasphotowords)   (real Chromium, the REAL app)
//
// [stated] Brad 2026-12-02 11:24 CT "yes" — the emptycam review's leftover
// (WAITING 2026-12-01): every 📷 icon asks "does the folder hold a picture?"
// since v0.9.2193, but some WORDS still said "has photos" from the folder link
// alone, so customer Tony's empty-folder items read "Has photos" there.
//
// Owner: drive.js — rrPhotoWordAttrs / rrPhotoWordStart / rrPhotoWordsFill (a word
// starts "checking photos…", then the folder answers) and rrFolderHasPhotosKnown /
// rrFolderHasPhotosCheckAll (the answers every folder read leaves behind, kept 10
// minutes, forgotten on a photo change; a gentle pass, 4 at a time).
//   C  the copy picker ("Which copy?"): Has photos / No photos by the folder
//   A  the Photo Inbox "attach to an item I own" list: has photos / no photos yet
//   S  the Photo Inbox rescue chooser (a drop-down and a single-copy line)
//   R  reports: the Has Photo column, its filter, the export, the builder's count;
//      a progress line while the folders are asked; a failed read says "?"
//   K  the answers are reused (no second read) and a photo change forgets them
//   P  planted offenders — each old "the link means photos" put back turns red
// ══════════════════════════════════════════════════════════════════════════
const { plantsOn, plantsSkipped } = require('./lib/plants');
const fs = require('fs'), path = require('path');
let chromium;
try { chromium = require('playwright').chromium; }
catch (e) { console.log('FAILED  —  photo_words_tests needs playwright and it is not installed.'); process.exit(1); }
const APP = path.join(__dirname, '..', 'app');
let pass = 0, fail = 0;
function ok(n, cond, extra) { console.log((cond ? 'PASS' : 'FAIL') + '  ' + n + (cond ? '' : '  -> ' + (extra == null ? '' : String(extra)).slice(0, 800))); cond ? pass++ : fail++; }

const F = (id) => 'https://drive.google.com/drive/folders/' + id;
const LINKS = { EMPTY: F('EMPTY_aaaa'), FULL: F('FULL_bbbbb'), BROKEN: F('BROKEN_ccc'), FULL2: F('FULL_ddddd') };

async function scenario(pg) {
  return pg.evaluate(async (L) => {
    const R = {};
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    window.showToast = (m) => { R.toasts = (R.toasts || []).concat([String(m)]); };
    const mk = (n, t) => ({ itemNum: n, variation: '', itemType: t, _era: 'pw', _tab: 'Lionel PW - Items', description: t + ' ' + n, roadName: '', rowId: 'RID-' + n });
    state.masterData = [mk('2343', 'Diesel'), mk('6464', 'Boxcar'), mk('726', 'Steam')];
    _rebuildMasterIndex();
    const pd = (inv, n, x) => Object.assign({ owned: true, itemNum: n, variation: '', era: 'pw', manufacturer: 'Lionel', inventoryId: String(inv), row: inv + 1, condition: '7' }, x || {});
    state.personalData = {
      '101': pd(101, '2343', { photoItem: L.EMPTY }),     // a link to an EMPTY folder (Tony's case)
      '102': pd(102, '2343', { photoItem: L.FULL }),      // a folder with a picture
      '103': pd(103, '2343'),                             // no link
      '104': pd(104, '2343', { photoItem: L.BROKEN }),    // the read fails (signed out / offline)
      '201': pd(201, '6464', { photoItem: L.FULL2 }),
      '301': pd(301, '726'),
    };
    window.accessToken = 'test-token';
    const calls = [];
    window._pwCalls = calls;
    window.driveGetFolderPhotos = async (l) => {
      calls.push(l);
      await sleep(30);
      if (/BROKEN/.test(l)) return null;
      return /FULL/.test(l) ? [{ id: 'P-' + l.slice(-5), name: 'a.jpg' }] : [];
    };
    rrFolderReadForget();
    const realDriveRequest = window.driveRequest, realUpload = window.driveUploadFile;
    const au = document.getElementById('auth-screen'); if (au) au.style.display = 'none';
    document.getElementById('app').classList.add('active');

    // ── C — the copy picker ──
    const idx = state.masterData.findIndex(m => m.itemNum === '2343');
    window._lastDetailPdKey = '101'; window._lastDetailCopyInv = '101';
    rrShowCopyPicker(idx);
    const pick = () => Array.from(document.querySelectorAll('#rr-copy-picker button')).filter(b => /Copy \d/.test(b.textContent))
      .map(b => { const m = b.textContent.match(/Inventory ID (\d+)/); return [m ? m[1] : '?', /checking photos/.test(b.textContent) ? 'checking' : /Has photos/.test(b.textContent) ? 'yes' : /not checked/.test(b.textContent) ? 'unk' : /No photos/.test(b.textContent) ? 'no' : '?']; });
    R.c0 = pick();
    await sleep(250);
    R.c1 = pick();
    const cp = document.getElementById('rr-copy-picker'); if (cp) cp.remove();

    // ── A — the Photo Inbox attach list ──
    const box = document.createElement('div'); box.id = 'pin-attach-list'; document.body.appendChild(box);
    window._pinAttachSearch('2343');
    await sleep(250);
    R.a1 = Array.from(box.querySelectorAll('button')).map(b => b.textContent.replace(/\s+/g, ' ').trim());
    box.remove();

    // ── S — the rescue chooser ──
    window._rrRescuePlan = () => ({ skipped: 0, units: [
      { num: '2343', role: '', files: [{ id: 'x1' }], candidates: ['101', '102', '103'], target: '101', auto: false },
      { num: '6464', role: '', files: [{ id: 'x2' }], candidates: ['201'], target: '201', auto: true },
      { num: '726', role: '', files: [{ id: 'x3' }], candidates: ['301'], target: '301', auto: true } ] });
    window.driveRequest = async () => ({ files: [{ id: 'INBOX' }] });
    try { await window.rrPhotoRescueScan(); } catch (e) { R.sErr = String(e.message || e); }
    await sleep(300);
    const ov = document.getElementById('rr-rescue-ov');
    R.s1 = ov ? { opts: Array.from(ov.querySelectorAll('option')).map(o => o.textContent), text: ov.textContent.replace(/\s+/g, ' ') } : null;
    if (ov) ov.remove();

    // ── R — reports ──
    rrFolderReadForget(); calls.length = 0;
    const def = { id: 'pwtest', name: 'Photo words test', filters: {}, colEnabled: { itemNum: true, hasPhoto: true }, colOrder: ['itemNum', 'hasPhoto'] };
    // a saved report, picked in the report list — after the folders answer, the app redraws the PICKED report
    state.savedReports = [def];
    let sel = document.getElementById('report-type');
    if (!sel) { sel = document.createElement('select'); sel.id = 'report-type'; document.body.appendChild(sel); }
    const opt = document.createElement('option'); opt.value = 'custom:pwtest'; opt.textContent = def.name; sel.appendChild(opt); sel.value = 'custom:pwtest';
    buildCustomReport(def);
    R.r0 = (document.getElementById('report-tbody') || {}).textContent || '';
    await sleep(500);
    const rows = () => Array.from(document.querySelectorAll('#report-tbody tr')).map(tr => Array.from(tr.children).map(td => td.textContent.trim()));
    R.r1 = rows();
    R.r1calls = calls.length;
    // the filter: Yes / No
    buildCustomReport(Object.assign({}, def, { filters: { hasPhoto: 'Yes' } })); await sleep(100);
    R.rYes = rows();
    buildCustomReport(Object.assign({}, def, { filters: { hasPhoto: 'No' } })); await sleep(100);
    R.rNo = rows();
    R.rCalls2 = calls.length;   // K: the answers were reused — no new reads
    // the export (CSV) — catch the blob
    let csv = null;
    const realBlob = window.Blob;
    window.Blob = function (parts, o) { if (csv === null && parts && typeof parts[0] === 'string') csv = parts.join(''); return new realBlob(parts, o); };
    const realCreate = URL.createObjectURL; URL.createObjectURL = () => 'blob:x';
    const realClick = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () {};
    try { exportCustomReport(def); } catch (e) { R.xErr = String(e.message || e); }
    await sleep(50);
    window.Blob = realBlob; URL.createObjectURL = realCreate; HTMLAnchorElement.prototype.click = realClick;
    R.x1 = csv;
    // K — a photo change on a copy forgets that folder's answer: the next report asks it again
    calls.length = 0;
    rrThumbBust(state.personalData['101']);
    buildCustomReport(def); await sleep(400);
    R.k1 = calls.slice();
    // the export asks first when answers are missing
    rrFolderReadForget(); calls.length = 0; csv = null;
    window.Blob = function (parts, o) { if (csv === null && parts && typeof parts[0] === 'string') csv = parts.join(''); return new realBlob(parts, o); };
    URL.createObjectURL = () => 'blob:x'; HTMLAnchorElement.prototype.click = function () {};
    exportCustomReport(def);
    R.x2pre = csv;
    await sleep(500);
    R.x2 = csv; R.x2calls = calls.length;
    window.Blob = realBlob; URL.createObjectURL = realCreate; HTMLAnchorElement.prototype.click = realClick;
    // B — the report builder's live count with Has Photo = Yes (asks the folders, then counts)
    rrFolderReadForget(); calls.length = 0;
    try { openReportBuilder(); } catch (e) { R.bErr = String(e.message || e); }
    await sleep(150);
    _rbState.filters = Object.assign({}, _rbState.filters || {}, { hasPhoto: 'Yes' });
    _rbPaintMatch();
    R.b0 = ((document.getElementById('rb-match-top') || {}).textContent || '') + '|' + ((document.getElementById('rb-match-foot') || {}).textContent || '');
    await sleep(500);
    R.b1 = ((document.getElementById('rb-match-top') || {}).textContent || '') + '|' + ((document.getElementById('rb-match-foot') || {}).textContent || '');
    R.b1calls = calls.length;
    try { _rbCloseOverlaySilently(); } catch (e) {}

    // F — a report narrowed by another filter asks ONLY its own rows' folders
    rrFolderReadForget(); calls.length = 0;
    const defF = Object.assign({}, def, { id: 'pwF', filters: { itemType: ['Boxcar'] } });
    state.savedReports = [def, defF]; { const o2 = document.createElement('option'); o2.value = 'custom:pwF'; sel.appendChild(o2); sel.value = 'custom:pwF'; }
    buildCustomReport(defF); await sleep(300);
    R.f1 = { calls: calls.slice(), rows: rows() };
    sel.value = 'custom:pwtest';

    // D — ANY change to Drive retires the remembered answers (a move or trash through driveRequest,
    // a photo upload through driveUploadFile)
    rrFolderReadForget(); calls.length = 0;
    await rrFolderPhotosOnce(L.FULL);
    R.d0 = rrFolderHasPhotosKnown(L.FULL);
    window.driveRequest = realDriveRequest;
    try { await window.driveRequest('PATCH', '/files/x?fields=id', { trashed: true }); } catch (e) {}
    R.d1 = rrFolderHasPhotosKnown(L.FULL);
    await rrFolderPhotosOnce(L.FULL);
    R.d2 = rrFolderHasPhotosKnown(L.FULL);
    try { await realUpload(new Blob(['x'], { type: 'image/jpeg' }), 'x.jpg', 'FOLDERX'); } catch (e) {}
    R.d3 = rrFolderHasPhotosKnown(L.FULL);
    // a read that was still on its way when Drive changed is not kept
    const slow = rrFolderPhotosOnce(L.FULL2);
    rrPhotoDriveChanged();
    await slow;
    R.d4 = rrFolderHasPhotosKnown(L.FULL2);

    // L — Drive changing in the middle of a report's pass: the report still draws, ONCE, and stops
    rrFolderReadForget(); calls.length = 0;
    const realGet = window.driveGetFolderPhotos;
    window.driveGetFolderPhotos = async (l) => { if (/EMPTY/.test(l)) rrPhotoDriveChanged(); return realGet(l); };
    buildCustomReport(def); await sleep(700);
    R.l1 = { calls: calls.length, body: (document.getElementById('report-tbody') || {}).textContent || '', rows: rows() };
    window.driveGetFolderPhotos = realGet;

    // J — an export of the WHOLE collection asked for while a narrowed report's pass runs:
    // its other rows are asked too (one more pass), never shown "Couldn't check" for not being asked
    rrFolderReadForget(); calls.length = 0;
    sel.value = 'custom:pwF';
    buildCustomReport(defF);                 // pass for the Boxcar row only (1 folder)
    csv = null;
    window.Blob = function (parts, o) { if (csv === null && parts && typeof parts[0] === 'string') csv = parts.join(''); return new realBlob(parts, o); };
    URL.createObjectURL = () => 'blob:x'; HTMLAnchorElement.prototype.click = function () {};
    exportCustomReport(def);                 // joins mid-pass
    await sleep(800);
    window.Blob = realBlob; URL.createObjectURL = realCreate; HTMLAnchorElement.prototype.click = realClick;
    R.j1 = { calls: calls.length, csv: csv };
    sel.value = 'custom:pwtest';

    // M — a screen that joins a running pass sees the pass's live count, not a frozen "0 of N"
    rrFolderReadForget(); calls.length = 0;
    const realGetM = window.driveGetFolderPhotos;
    window.driveGetFolderPhotos = async (l) => { await sleep(120); return realGetM(l); };
    const pM = _rbPhotoPass([L.FULL, L.EMPTY, L.FULL2], () => {});
    await sleep(30);
    const gotM = [];
    _rbPhotoPass([L.BROKEN], (d, t) => gotM.push([d, t]));
    await pM;
    window.driveGetFolderPhotos = realGetM;
    R.m1 = gotM;
    return R;
  }, LINKS);
}

async function openApp(browser, served) {
  const pg = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**', r => {
    const u = r.request().url(), base = u.split('?')[0];
    if (!u.startsWith('file://')) return r.abort();
    const name = base.split('/').pop();
    if (served && served[name] != null) return r.fulfill({ body: served[name], contentType: 'application/javascript' });
    return r.continue();
  });
  await pg.goto('file://' + path.join(APP, 'index.html'), { waitUntil: 'domcontentloaded' });
  await pg.waitForTimeout(900);
  return { pg, errs };
}

const J = (a) => JSON.stringify(a);
const cell = (rows, inv) => { const r = (rows || []).find(x => x[0] === inv); return r ? r[1] : 'NO ROW'; };
const RULES = {
  C1: ['copy picker: a copy with a link starts "checking photos…" (never a guess); no link says No photos at once', r => J(r.c0) === J([['101', 'checking'], ['102', 'checking'], ['103', 'no'], ['104', 'checking']])],
  C2: ['copy picker: EMPTY folder → No photos; a picture → Has photos; a failed read → "photo folder (not checked)"', r => J(r.c1) === J([['101', 'no'], ['102', 'yes'], ['103', 'no'], ['104', 'unk']])],
  A1: ['Photo Inbox attach list: the empty-folder copy says "no photos yet", the full one "has photos"', r => {
    const t = (r.a1 || []).join(' | ');
    return (r.a1 || []).length === 4 && (r.a1 || []).filter(x => / has photos/.test(x)).length === 1 && (r.a1 || []).filter(x => /no photos yet/.test(x)).length === 2
      && (r.a1 || []).filter(x => /not checked/.test(x)).length === 1 && !/checking/.test(t);
  }],
  S1: ['rescue drop-down: options carry the folder\'s answer after the label', r => r.s1 && J(r.s1.opts.map(o => o.replace(/^2343 · Cond 7 · /, ''))) === J(['no photos yet', 'has photos', 'no photos yet'])],
  S2: ['rescue single-copy line: a full folder says "has photos (will add to its folder)"; no link "no photos yet"', r => r.s1 && /6464 · has photos \(will add to its folder\)/.test(r.s1.text) && /726 · no photos yet(?! \(will)/.test(r.s1.text)],
  R0: ['report: while the folders are asked, a progress line ("Checking photo folders 0 of 4…")', r => /Checking photo folders 0 of 4/.test(r.r0)],
  R1: ['report: Has Photo ✓ only for folders holding a picture; — for empty or no link; ? when the read failed', r =>
    cell(r.r1, '2343') !== 'NO ROW' && J(r.r1.filter(x => x[0] !== '' && !/items/.test(x[0])).map(x => x[1]).sort()) === J(['—', '—', '?', '✓', '✓', '—'].sort())],
  R2: ['report filter Has Photo = Yes keeps only the two copies whose folders hold a picture', r => (r.rYes || []).filter(x => x.length === 2).length === 2 && (r.rYes || []).every(x => x.length < 2 || x[1] === '✓')],
  R3: ['report filter Has Photo = No: empty folder + no link (3); the failed read is neither', r => (r.rNo || []).filter(x => x.length === 2).length === 3 && (r.rNo || []).every(x => x.length < 2 || x[1] === '—')],
  X1: ['export: the CSV says Yes / No / Couldn\'t check by the folder', r => {
    const lines = String(r.x1 || '').split('\n').slice(1).map(l => l.split(',')[1]).map(v => String(v).replace(/"/g, '')).sort();
    return J(lines) === J(['Couldn\'t check', 'No', 'No', 'No', 'Yes', 'Yes'].sort());
  }],
  X2: ['export with nothing asked yet: asks the folders FIRST, then writes the file (no guess)', r => r.x2pre === null && r.x2calls === 4 && /Yes/.test(String(r.x2 || ''))],
  B1: ['report builder: Has Photo = Yes asks the folders (progress), then counts only the 2 copies with pictures', r => /Checking photo folders 0 of 4/.test(r.b0) && !/All 6/.test(r.b0) && /2 of your 6 items match/.test(r.b1) && r.b1calls === 4],
  F1: ['a report narrowed by another filter (Boxcar) asks only its own row\'s folder', r => J(r.f1.calls) === J([LINKS.FULL2]) && r.f1.rows.some(x => x[0] === '6464' && x[1] === '✓')],
  D1: ['any change to Drive retires the remembered answers: a move/trash (driveRequest) and a photo upload (driveUploadFile)', r => r.d0 === true && r.d1 === undefined && r.d2 === true && r.d3 === undefined],
  D2: ['a read still on its way when Drive changed is not remembered', r => r.d4 === undefined],
  L1: ['Drive changing mid-pass: the report draws once ("?" where it could not be sure) and asks no more', r => r.l1.calls === 4 && !/Checking photo folders/.test(r.l1.body) && (r.l1.rows || []).some(x => x[1] === '?')],
  M1: ['a screen that joins a running photo check is told the live count, ending at "3 of 3"', r => Array.isArray(r.m1) && r.m1.length >= 1 && r.m1[r.m1.length - 1][0] === 3 && r.m1[r.m1.length - 1][1] === 3],
  J1: ['an export that joins a running pass has its own rows asked too: only the failed read says "Couldn\'t check"', r => r.j1.calls === 4 && (String(r.j1.csv || '').match(/Couldn't check/g) || []).length === 1 && (String(r.j1.csv || '').match(/Yes/g) || []).length === 2],
  K1: ['the answers are reused: the filtered and exported reports make no new folder reads', r => r.r1calls === 4 && r.rCalls2 === 4],
  K2: ['a photo change on a copy forgets ITS folder only: the next report asks that one folder again', r => J(r.k1) === J([LINKS.EMPTY])],
};

(async () => {
  const src = (n) => fs.readFileSync(path.join(APP, n), 'utf8');
  // S — no "has photos" word decides from the link alone any more (source scan, planted below)
  const OLD = [
    ['app-collection.js', "bits.push(rrPhotoLinkOf(p) ? 'Has photos' : 'No photos');"],
    ['photo-inbox-tools.js', "bits.push(pd.photoItem ? 'has photos' : 'no photos yet');"],
    ['photo-inbox-tools.js', "(p.photoItem ? ' · has photos' : ' · no photos yet')"],
    ['reports.js', "case 'hasPhoto':      return pd.photoItem ? 'Yes' : 'No';"],
    ['reports.js', "const h=!!pd.photoItem; if(f.hasPhoto==='Yes'&&!h)"],
  ];
  const offenders = (read) => OLD.filter(([f, t]) => read(f).indexOf(t) >= 0).map(([f]) => f);
  ok('S1 no "has photos" word decides from the folder link alone (5 old spellings gone)', offenders(src).length === 0, offenders(src).join(', '));
  ok('S2 …and the scan fires on one planted back', offenders(n => n === 'reports.js' ? src(n) + "\n//" + OLD[3][1] : src(n)).length === 1);

  const ex = '/opt/pw-browsers/chromium';
  const browser = await chromium.launch(fs.existsSync(ex) ? { executablePath: ex } : {});
  const o = await openApp(browser, null);
  let R = null;
  try { R = await scenario(o.pg); } catch (e) { ok('scenario runs', false, e.message); }
  if (R) Object.keys(RULES).forEach(k => { let v = false; try { v = !!RULES[k][1](R); } catch (e) {} ok(k + ' ' + RULES[k][0], v, J(R)); });
  ok('no page errors', o.errs.length === 0, o.errs.join(' | '));
  await o.pg.close();

  const plant = (n, from, to) => { const s = src(n); const c = s.split(from).length - 1; if (c !== 1) throw new Error('plant anchor found ' + c + ' times in ' + n + ': ' + from.slice(0, 70)); return { [n]: s.split(from).join(to) }; };
  const plants = [
    ['P1 the shared word reads the link, not the folder', () => plant('drive.js', "      else set(ph.length ? (el.getAttribute('data-pw-yes') || '') : (el.getAttribute('data-pw-no') || ''));", "      else set(el.getAttribute('data-pw-yes') || '');"), ['C2', 'A1']],
    ['P2 a failed read claims photos', () => plant('drive.js', "      if (ph == null) set(RR_PHOTO_WORDS.unknown);", "      if (ph == null) set(el.getAttribute('data-pw-yes') || '');"), ['C2']],
    ['P3 the copy picker never fills its words', () => plant('app-collection.js', "  if (typeof rrPhotoWordsFill === 'function') rrPhotoWordsFill(overlay);\n", ""), ['C2']],
    ['P4 the attach list never fills its words', () => plant('photo-inbox-tools.js', "    el.innerHTML = h;\n    if (typeof rrPhotoWordsFill === 'function') rrPhotoWordsFill(el);", "    el.innerHTML = h;"), ['A1']],
    ['P5 the rescue chooser never fills its words', () => plant('photo-inbox-tools.js', "    if (typeof rrPhotoWordsFill === 'function') rrPhotoWordsFill(ov);   // 2026-12-02 (hasphotowords)\n", ""), ['S1', 'S2']],
    ['P6 the report column back to the link', () => plant('reports.js', "    case 'hasPhoto':      { const h = _rbHasPhoto(pd); return h === true ? 'Yes' : (h === false ? 'No' : RB_PHOTO_UNCHECKED); }", "    case 'hasPhoto':      return pd.photoItem ? 'Yes' : 'No';"), ['R1', 'X1']],
    ['P7 the report filter back to the link', () => plant('reports.js', "if (f.hasPhoto && f.hasPhoto!=='Either') { const h=_rbHasPhoto(pd); if(f.hasPhoto==='Yes'&&h!==true) return false; if(f.hasPhoto==='No'&&h!==false) return false; }", "if (f.hasPhoto && f.hasPhoto!=='Either') { const h=!!pd.photoItem; if(f.hasPhoto==='Yes'&&!h) return false; if(f.hasPhoto==='No'&&h) return false; }"), ['R2', 'R3']],
    ['P8 the report draws before the folders are asked', () => plant('reports.js', "  if (_rbUsesPhoto(def)) {\n    const _ask = _rbPhotoLinksToAsk(_rbRowsForPhoto(_rbAllRows(), def.filters));\n    if (_ask.length) {\n      tbody.innerHTML", "  if (false) {\n    const _ask = 0;\n    if (_ask.length) {\n      tbody.innerHTML"), ['R0', 'R1']],
    ['P9 the export writes before the folders are asked', () => plant('reports.js', "function exportCustomReport(def) {\n  if (_rbUsesPhoto(def)) {", "function exportCustomReport(def) {\n  if (false) {"), ['X2']],
    ['P12 the builder counts before the folders are asked', () => plant('reports.js', "  if (_rbState && _rbUsesPhoto(_rbState)) {", "  if (false) {"), ['B1']],
    ['P10 the answers are not kept (every report reads every folder again)', () => plant('drive.js', "_rrPhotoAnswerKeep(link, r, gen0); return r; },", "return r; },"), ['K1']],
    ['P11 a photo change forgets nothing', () => plant('drive.js', "  if (link) { delete _rrFolderReadMemo[String(link)]; delete _rrPhotoAnswers[String(link)]; if (typeof rrPhotoDayForget === 'function') rrPhotoDayForget(link); }", "  if (link) { delete _rrFolderReadMemo[String(link)]; }"), ['K2']],
    ['P13 a report asks every folder in the collection again (other filters ignored)', () => plant('reports.js', "  const f2 = Object.assign({}, f || {}, { hasPhoto: 'Either' });\n  return (rows || []).filter(r => _rbRowPasses(r, f2, null));", "  return rows || [];"), ['F1']],
    ['P14 a move / trash no longer retires the answers', () => plant('drive.js', "  if (String(method || 'GET').toUpperCase() !== 'GET' && typeof rrPhotoDriveChanged === 'function') rrPhotoDriveChanged();\n", ""), ['D1']],
    ['P15 a photo upload no longer retires the answers', () => plant('drive.js', "  if (typeof rrPhotoDriveChanged === 'function') rrPhotoDriveChanged();   // 2026-12-02 (hasphotowords): every photo upload lands here\n", ""), ['D1']],
    ['P16 a read on its way across a Drive change is kept', () => plant('drive.js', "function _rrPhotoAnswerKeep(link, r, gen) {\n  if (gen !== undefined && gen !== _rrPhotoGen) return;   // Drive changed while this read was out\n", "function _rrPhotoAnswerKeep(link, r, gen) {\n"), ['D2']],
    ['P17 the finished pass asks again (a loop while Drive keeps changing)', () => plant('reports.js', " && !(_rbPhotoSettled && _rbPhotoSettled[l])", ""), ['L1']],
    ['P18 after a pass nothing is asked again — a caller that joined mid-pass gets "Couldn\'t check" for rows never asked', () => plant('reports.js', " && !(_rbPhotoSettled && _rbPhotoSettled[l])", " && !_rbPhotoSettled"), ['J1']],
    ['P19 a screen that joins mid-check is left at "0 of N"', () => plant('reports.js', "      _rbPhotoListeners.push(onProgress);\n", ""), ['M1']],
  ];
  if (!plantsOn()) plantsSkipped(plants.length);
  else for (const [name, mkServed, mustRed] of plants) {
    let served; try { served = mkServed(); } catch (e) { ok(name + ' — plant applies', false, e.message); continue; }
    const op = await openApp(browser, served);
    let Rp = null, threw = '';
    try { Rp = await scenario(op.pg); } catch (e) { threw = String(e && e.message || e); }
    const red = mustRed.filter(k => { if (!Rp) return true; try { return !RULES[k][1](Rp); } catch (e) { return true; } });
    ok(name + ' → turns ' + mustRed.join(', ') + ' red', red.length === mustRed.length, 'still green: ' + mustRed.filter(k => red.indexOf(k) < 0).join(', ') + (threw ? ' (threw: ' + threw.slice(0, 160) + ')' : ''));
    await op.pg.close();
  }
  await browser.close();
  console.log((fail ? 'FAILED' : 'PASSED') + '  —  photo_words: ' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
