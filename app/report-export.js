// ══════════════════════════════════════════════════════════════════
// report-export.js — PDF / Google Doc / print-with-photos for Reports
// Reuses: findMaster, _currencySymbol, driveGetFolderPhotos,
//         _fetchPhotoAsDataUrl, driveRequest, accessToken, state, INSURANCE_REPORT
// ══════════════════════════════════════════════════════════════════

// Owned items for the insurance/collection reports (same rule as reports.js).
function _repOwnedItems() {
  return Object.values(state.personalData).filter(function (pd) {
    if (!pd.owned) return false;
    var c = (pd.condition || '').toString().trim(), p = (pd.priceItem || '').toString().trim();
    var noC = !c || c === 'N/A', noP = !p || p === 'N/A';
    return !(pd.hasBox === 'Yes' && noC && noP);
  }).sort(function (a, b) {
    var ma = findMaster(a.itemNum, a.variation, a) || {}, mb = findMaster(b.itemNum, b.variation, b) || {};   // v0.9.1821: the owned rows
    if ((ma.itemType || 'ZZZ') !== (mb.itemType || 'ZZZ')) return (ma.itemType || 'ZZZ').localeCompare(mb.itemType || 'ZZZ');
    return (a.itemNum || '').localeCompare(b.itemNum || '', undefined, { numeric: true });
  });
}

// ── v0.9.1962 (Brad: "we need to keep past reports so that we can send those
// quickly") — a report has to be small enough to SEND. The insurance PDF drew
// each photo 36 points wide but embedded the whole camera picture, so his one
// saved copy was 142 MB (Gmail stops at 25). Each photo is re-drawn at this
// many pixels on its longest side first: 240 is more than a 300-dpi printer
// uses for a half-inch thumbnail, so the page looks the same.
var REP_PHOTO_MAX_PX = 240;
function _repShrinkDataUrl(dataUrl, maxPx) {
  return new Promise(function (resolve) {
    try {
      var im = new Image();
      im.onload = function () {
        try {
          var w = im.naturalWidth || im.width, h = im.naturalHeight || im.height;
          if (!w || !h) return resolve(dataUrl);
          var s = Math.min(1, maxPx / Math.max(w, h));
          var c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(w * s)); c.height = Math.max(1, Math.round(h * s));
          var x = c.getContext('2d');
          x.fillStyle = 'white'; x.fillRect(0, 0, c.width, c.height);   // canvas paint, not page colour
          x.drawImage(im, 0, 0, c.width, c.height);
          resolve(c.toDataURL('image/jpeg', 0.82));
        } catch (e) { resolve(dataUrl); }
      };
      im.onerror = function () { resolve(dataUrl); };
      im.src = dataUrl;
    } catch (e) { resolve(dataUrl); }
  });
}

// Preload the first Drive photo (as a data URL) for each item, with a small
// concurrency limit + progress callback. Returns map keyed by inventoryId.
async function _repPreloadPhotos(items, onProgress) {
  var out = {};
  var withPhoto = items.filter(function (p) { return p.photoItem; });
  var done = 0, total = withPhoto.length, i = 0, CONC = 6;
  if (onProgress) onProgress(0, total);
  async function one(pd) {
    try {
      var photos = await driveGetFolderPhotos(pd.photoItem);
      if (photos && photos.length) {
        var url = await _fetchPhotoAsDataUrl(photos[0].id);
        // v0.9.1962: shrink to the size it is printed at — the full camera
        // photo behind each 36-point thumbnail made Brad's insurance PDF 142 MB.
        if (url) url = await _repShrinkDataUrl(url, REP_PHOTO_MAX_PX);
        if (url) out[pd.inventoryId || (pd.itemNum + '|' + (pd.variation || ''))] = url;
      }
    } catch (e) { /* skip */ }
    done++; if (onProgress) onProgress(done, total);
  }
  async function worker() { while (i < withPhoto.length) { var pd = withPhoto[i++]; await one(pd); } }
  var workers = []; for (var w = 0; w < CONC; w++) workers.push(worker());
  await Promise.all(workers);
  return out;
}

// ══ v0.9.1966 — "Generating your report" ══════════════════════════════════
// Brad: "when you export to: pdf or what ever, there needs to be a pop up that
// says, generating report with a progress indicator". Nothing on screen said a
// report was being made, so a second press made a SECOND copy (two identical
// insurance PDFs at 8:32 AM). ONE pop-up, driven by the two calls every export
// already made (_repBtnBusy / _repBtnDone); while it works, another export is
// refused (_repWorking).
var _repWorking = false;
function _repProgOv() {
  var ov = document.getElementById('rep-gen-ov');
  if (ov) return ov;
  ov = document.createElement('div');
  ov.id = 'rep-gen-ov';
  ov.style.cssText = 'position:fixed;inset:0;z-index:9600;background:var(--scrim);display:flex;align-items:center;justify-content:center;padding:1rem';
  ov.innerHTML = '<div style="background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:1.2rem 1.3rem;width:100%;max-width:420px">' +
      '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:0.6rem">' +
        '<strong id="rep-gen-title" style="font-size:1.05rem;color:var(--text)">Generating your report</strong>' +
        '<button data-close onclick="var o=document.getElementById(\'rep-gen-ov\');if(o)o.style.display=\'none\'" aria-label="Hide" title="Hide — the report keeps going" style="background:none;border:none;color:var(--text-dim);font-size:1.25rem;cursor:pointer;line-height:1">\u2715</button>' +
      '</div>' +
      '<div id="rep-gen-label" style="font-size:0.88rem;color:var(--text-mid);margin-bottom:0.6rem">Working\u2026</div>' +
      '<div style="height:10px;border-radius:6px;background:var(--surface2);overflow:hidden">' +
        '<div id="rep-gen-bar" style="height:100%;width:8%;border-radius:6px;background:var(--accent);transition:width 0.25s"></div>' +
      '</div>' +
    '</div>';
  document.body.appendChild(ov);
  if (typeof rrDismissGuard === 'function') rrDismissGuard(ov, function () { ov.style.display = 'none'; });
  return ov;
}
// label words; done/total (optional) fill the bar — without them it creeps on its own
function _repBtnBusy(label, done, total) {
  _repWorking = true;
  var ids = ['rep-pdf-btn', 'rep-gdoc-btn', 'rep-print-btn'];
  ids.forEach(function (id) { var b = document.getElementById(id); if (b) b.disabled = true; });
  var s = document.getElementById('rep-export-status');
  if (s) { s.style.display = ''; s.textContent = label || 'Working…'; }
  try {
    var ov = _repProgOv();
    var t = document.getElementById('rep-gen-title'); if (t) t.textContent = 'Generating your report';
    var l = document.getElementById('rep-gen-label'); if (l) l.textContent = label || 'Working\u2026';
    var bar = document.getElementById('rep-gen-bar');
    if (bar) {
      var pct = (total > 0) ? Math.max(5, Math.min(95, Math.round(done / total * 90) + 5))
        : Math.min(95, (parseFloat(bar.style.width) || 8) + 12);
      bar.style.width = pct + '%';
    }
  } catch (e) {}
}
function _repBtnDone(msg) {
  _repWorking = false;
  ['rep-pdf-btn', 'rep-gdoc-btn', 'rep-print-btn'].forEach(function (id) { var b = document.getElementById(id); if (b) b.disabled = false; });
  var s = document.getElementById('rep-export-status');
  if (s) { if (msg) { s.textContent = msg; setTimeout(function () { s.style.display = 'none'; }, 4000); } else { s.style.display = 'none'; } }
  var ov = document.getElementById('rep-gen-ov');
  if (!ov) return;
  if (!msg) { ov.remove(); return; }
  var t = document.getElementById('rep-gen-title'); if (t) t.textContent = 'Done';
  var l = document.getElementById('rep-gen-label'); if (l) l.textContent = msg;
  var bar = document.getElementById('rep-gen-bar'); if (bar) bar.style.width = '100%';
  setTimeout(function () { var o = document.getElementById('rep-gen-ov'); if (o && !_repWorking) o.remove(); }, 2500);
}
// Building a PDF holds the screen still, so the pop-up is given a moment to
// show the new step before the work starts — otherwise "Building the PDF…"
// would never be seen and the screen would sit on the last photo count.
function _repPaint() { return new Promise(function (r) { setTimeout(r, 40); }); }
// A second export while one is being made is refused — that is how two
// identical copies landed in Past reports.
function _repStillWorking() {
  if (!_repWorking) return false;
  try { var ov = document.getElementById('rep-gen-ov'); if (ov) ov.style.display = 'flex'; } catch (e) {}
  showToast('Still making the last report \u2014 one moment', 2500);
  return true;
}
// v0.9.1966: a saved report's name carries the LOCAL date and time, so two
// made the same day can be told apart (the date was UTC, a day ahead at night).
function _repStampName(base, ext) {
  var d = new Date(), p = function (n) { return (n < 10 ? '0' : '') + n; };
  return base + '-' + d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes()) + (ext || '');
}

// ── Download PDF (insurance = rich w/ photos; other types = table) ──
async function exportReportPDF() {
  if (_repStillWorking()) return;   // v0.9.1966
  var type = (document.getElementById('report-type') || {}).value || 'insurance';
  if (!(window.jspdf && window.jspdf.jsPDF)) { showToast('The PDF maker is still loading \u2014 try again in a moment.', 4000, true); return; }
  try {
    if (type === 'insurance') { await _insurancePDF(); }
    else { _repBtnBusy('Building the PDF\u2026'); await _repPaint(); _tablePDF(type); }
  } catch (e) { console.error('[Report PDF]', e); showToast(rrSaveError(e, 'the PDF', { kept: false }), 6000, true); _repBtnDone(); }
}

async function _insurancePDF() {
  _repBtnBusy('Loading photos\u2026', 0, 1);
  var items = _repOwnedItems();
  var photos = await _repPreloadPhotos(items, function (d, t) { _repBtnBusy('Loading photos \u2014 ' + d + ' of ' + t, d, t); });
  _repBtnBusy('Building the PDF\u2026');
  await _repPaint();
  var CFG = (typeof INSURANCE_REPORT !== 'undefined') ? INSURANCE_REPORT : {};
  var doc = new window.jspdf.jsPDF({ unit: 'pt', format: 'letter' });
  var pageW = doc.internal.pageSize.getWidth(), pageH = doc.internal.pageSize.getHeight();
  var M = 36, y = 0;
  var sym = (typeof _currencySymbol === 'function') ? _currencySymbol() : '$';
  var owner = (typeof rrUserName === 'function') ? rrUserName() : ((state.user && state.user.name) ? state.user.name : '');   // v0.9.1920
  var dateStr = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  var totalWorth = 0; items.forEach(function (pd) { totalWorth += parseFloat(pd.userEstWorth || 0) || 0; });

  // Header band
  doc.setFillColor(26, 29, 58); doc.rect(0, 0, pageW, 54, 'F');
  doc.setFont('helvetica', 'bold'); doc.setFontSize(16); doc.setTextColor(240, 80, 8);
  doc.text(CFG.title || 'Model Train Collection — Insurance Documentation', M, 26);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(210, 210, 220);
  doc.text((CFG.subtitle || 'Prepared for scheduled-coverage submission'), M, 42);
  y = 72;
  doc.setTextColor(40, 40, 40); doc.setFontSize(10);
  doc.text('Owner: ' + (owner || '—') + '     Generated: ' + dateStr + '     Items: ' + items.length, M, y); y += 16;
  doc.setFont('helvetica', 'bold'); doc.text('Total Estimated Worth: ' + sym + Math.round(totalWorth).toLocaleString(), M, y); y += 6;
  doc.setDrawColor(200); doc.line(M, y, pageW - M, y); y += 16;

  // Column layout
  var cols = [
    { k: 'photo', w: 46 }, { k: 'num', w: 70 }, { k: 'desc', w: 176 },
    { k: 'var', w: 40 }, { k: 'cond', w: 42 }, { k: 'box', w: 40 }, { k: 'val', w: 66 }
  ];
  var labels = ['Photo', 'Item #', 'Description', 'Var #', 'Cond.', 'Box', 'Value'];
  function colX(i) { var x = M; for (var j = 0; j < i; j++) x += cols[j].w; return x; }
  function header() {
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.setTextColor(60, 60, 60);
    doc.setFillColor(238, 238, 238); doc.rect(M, y, pageW - M * 2, 18, 'F');
    labels.forEach(function (lb, i) { doc.text(lb, colX(i) + 3, y + 12); });
    y += 18;
  }
  header();
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(20, 20, 20);
  var ROWH = 40;
  items.forEach(function (pd) {
    if (y + ROWH > pageH - 70) { doc.addPage(); y = M; header(); doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(20, 20, 20); }
    var m = rrOwnShown(findMaster(pd.itemNum, pd.variation, pd) || {}, pd);
    var desc = m.roadName || m.description || m.itemType || '';
    var key = pd.inventoryId || (pd.itemNum + '|' + (pd.variation || ''));
    var img = photos[key];
    if (img) { try { doc.addImage(img, 'JPEG', colX(0) + 2, y + 2, 36, 36, '', 'FAST'); } catch (e) {} }
    doc.text(String(pd.itemNum || ''), colX(1) + 3, y + 16);
    doc.text(doc.splitTextToSize(desc, cols[2].w - 6), colX(2) + 3, y + 12);
    doc.text(String((typeof rrVarWithKw === 'function' ? rrVarWithKw(pd) : pd.variation) || '—'), colX(3) + 3, y + 16);   // kwnumbers
    doc.text(String(pd.condition || '—'), colX(4) + 3, y + 16);
    doc.text(String(pd.hasBox || '—'), colX(5) + 3, y + 16);
    var val = pd.userEstWorth ? sym + parseFloat(pd.userEstWorth).toLocaleString() : '—';
    doc.text(val, colX(6) + cols[6].w - 3, y + 16, { align: 'right' });
    doc.setDrawColor(225); doc.line(M, y + ROWH, pageW - M, y + ROWH);
    y += ROWH;
  });

  // Certification + signature
  if (y + 90 > pageH - 40) { doc.addPage(); y = M; }
  y += 18; doc.setFontSize(8.5); doc.setTextColor(90, 90, 90);
  if (items.some(function (pd) { return Object.keys(rrOwnMarks(pd)).length; })) { doc.text(RR_OWN_WORDS.printed, M, y); y += 16; }   // ownwords
  doc.text(doc.splitTextToSize(CFG.footerCertification || 'I certify that the items listed above represent my personal model train collection as of the date shown. Values are estimated for insurance purposes only and do not constitute a professional appraisal.', pageW - M * 2), M, y);
  y += 54; doc.setDrawColor(120);
  doc.line(M, y, M + 220, y); doc.line(pageW - M - 160, y, pageW - M, y);
  doc.setFontSize(8); doc.setTextColor(90, 90, 90);
  doc.text('Owner signature', M, y + 12); doc.text('Date', pageW - M - 160, y + 12);

  var _fn = _repStampName('insurance-report', '.pdf');
  try { _archiveBlob(doc.output('blob'), _fn, 'application/pdf'); } catch (e) {}
  doc.save(_fn);
  _repBtnDone('PDF downloaded \u2014 and kept in Past reports');
}

// Generic table PDF (Full Collection / Want-Upgrade-Parts) from the rendered table.
// v0.9.1327 — ONE reader for a report's title, instead of two guesses.
//
// Both exporters (PDF and the Google Doc / print HTML) computed the title as
// `(type === 'collection') ? 'Full Collection' : 'Want / Upgrade / Parts'` —
// i.e. "anything that is not the collection report must be the want report."
// It is not: REPORT_DEFS also has 'insurance' and 'contacts', and _repSetType
// appends unknown option values, so custom saved reports (custom:<id>) land
// here too. Exporting the Contacts report produced a document headed
// "THE RAIL ROSTER — Want / Upgrade / Parts", saved as
// want-upgrade-parts-<date>.pdf. A collector emails that to a dealer.
//
// The report registry already knows every report's real name, so ask it.
function _repTitleOf(type) {
  try {
    if (typeof REPORT_DEFS !== 'undefined' && Array.isArray(REPORT_DEFS)) {
      var d = REPORT_DEFS.find(function (r) { return r && r.id === type; });
      if (d && d.name) return d.name;
    }
  } catch (e) {}
  // A custom saved report carries its own name in the picker; fall back to a
  // truthful generic rather than to another report's title.
  if (typeof type === 'string' && type.indexOf('custom:') === 0) return 'Custom Report';
  return 'Collection Report';
}
// Filename twin of the above — same source, so the two can never disagree.
function _repSlugOf(type) {
  return String(_repTitleOf(type) || 'report')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'report';
}

function _tablePDF(type) {
  _repBtnBusy('Building the PDF\u2026');
  var doc = new window.jspdf.jsPDF({ unit: 'pt', format: 'letter', orientation: 'landscape' });
  var pageW = doc.internal.pageSize.getWidth(), pageH = doc.internal.pageSize.getHeight(), M = 36, y = 40;
  var title = _repTitleOf(type);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(15); doc.setTextColor(240, 80, 8);
  doc.text('THE RAIL ROSTER — ' + title, M, y); y += 8;
  doc.setDrawColor(200); doc.line(M, y, pageW - M, y); y += 16;
  var thead = document.getElementById('report-thead'), tbody = document.getElementById('report-tbody');
  var heads = [].slice.call(thead.querySelectorAll('th')).map(function (t) { return t.textContent.trim(); });
  var rows = [].slice.call(tbody.querySelectorAll('tr')).map(function (tr) {
    return [].slice.call(tr.querySelectorAll('td')).map(function (td) { return td.textContent.trim(); });
  });

  // ── v0.9.1553 (Brad: "we don't get a jumbled mess in some columns like
  // description") ──────────────────────────────────────────────────────
  // Three faults, one appearance:
  //   1. Every column was given the SAME width — Description got exactly as
  //      much room as "Box", so it wrapped to four or five lines.
  //   2. The row height was a FIXED 18pt however many lines it wrapped to,
  //      so those lines were drawn straight over the next row. Not cramped —
  //      overlapping.
  //   3. Columns that are empty on every single row (Variation, Box, All
  //      Original on a freshly imported collection) still took their share
  //      of the page.
  // Fixed below in that order: drop empty columns, weight the widths, and
  // let a row be as tall as its tallest cell.

  // 1. A column nobody filled in is not worth a ninth of the page.
  var _blank = function (v) { var t = String(v || '').trim(); return !t || t === '—' || t === '-'; };
  var keep = heads.map(function (_, i) {
    return rows.some(function (r) { return !_blank(r[i]); });
  });
  if (keep.indexOf(true) < 0) keep = heads.map(function () { return true; });
  var dropped = keep.filter(function (k) { return !k; }).length;
  heads = heads.filter(function (_, i) { return keep[i]; });
  rows = rows.map(function (r) { return r.filter(function (_, i) { return keep[i]; }); });

  // 2. Weight the widths by what the column holds. Text columns get room;
  //    a condition of "10" does not need eighty points.
  var WEIGHT = { description: 4, notes: 2.4, name: 3, item: 1.2, 'item #': 1.2, number: 1.2,
                 location: 1.6, variation: 0.9, condition: 0.8, box: 0.7, 'all original': 0.9,
                 'est. worth': 1, worth: 1, value: 1, price: 1, type: 1.1, maker: 1.1,
                 manufacturer: 1.1, road: 1.3, 'road name': 1.3, year: 0.8, era: 0.9 };
  var weights = heads.map(function (h) {
    var k = String(h || '').toLowerCase().trim();
    if (WEIGHT[k]) return WEIGHT[k];
    // An unknown column is sized by what is actually in it, not by guesswork.
    var i = heads.indexOf(h);
    var longest = 0;
    rows.forEach(function (r) { var L = String(r[i] || '').length; if (L > longest) longest = L; });
    return Math.max(0.8, Math.min(3, longest / 14));
  });
  var wSum = weights.reduce(function (a, b) { return a + b; }, 0) || 1;
  var avail = pageW - M * 2;
  var colW = weights.map(function (w) { return (w / wSum) * avail; });
  var colX = []; var acc = M;
  colW.forEach(function (w) { colX.push(acc); acc += w; });

  var FS = 8.5, LH = 10.5, PAD = 5;
  function drawHeader() {
    doc.setFillColor(238, 238, 238);
    doc.rect(M, y - 4, avail, 18, 'F');
    doc.setFont('helvetica', 'bold'); doc.setFontSize(FS); doc.setTextColor(60, 60, 60);
    heads.forEach(function (h, i) { doc.text(String(h || ''), colX[i] + 2, y + 8); });
    y += 18;
  }
  // 3. A row is as tall as its tallest cell — the whole point.
  function row(cells) {
    doc.setFont('helvetica', 'normal'); doc.setFontSize(FS); doc.setTextColor(20, 20, 20);
    var wrapped = cells.map(function (c, i) {
      return doc.splitTextToSize(String(c == null ? '' : c), Math.max(20, colW[i] - 6));
    });
    var lines = wrapped.reduce(function (m, w) { return Math.max(m, w.length); }, 1);
    var h = lines * LH + PAD;
    if (y + h > pageH - 30) { doc.addPage(); y = 40; drawHeader(); }
    wrapped.forEach(function (w, i) { doc.text(w, colX[i] + 2, y + 8); });
    y += h;
    // A hairline between rows, so a two-line description cannot be read as
    // two items.
    doc.setDrawColor(228); doc.line(M, y - 3, pageW - M, y - 3);
  }
  if (heads.length) drawHeader();
  rows.forEach(function (r) { row(r); });

  // Say what was left out rather than leaving a reader to wonder.
  if (dropped) {
    if (y > pageH - 40) { doc.addPage(); y = 40; }
    doc.setFont('helvetica', 'italic'); doc.setFontSize(7.5); doc.setTextColor(120, 120, 120);
    doc.text(dropped + ' column' + (dropped === 1 ? '' : 's') + ' left out of this report — nothing was recorded in ' +
             (dropped === 1 ? 'it' : 'them') + ' for any item.', M, y + 10);
  }
  var _fn2 = _repStampName(_repSlugOf(type), '.pdf');
  try { _archiveBlob(doc.output('blob'), _fn2, 'application/pdf'); } catch (e) {}
  doc.save(_fn2);
  _repBtnDone('PDF downloaded \u2014 and kept in Past reports');
}

// ── Google Doc export (editable; sign / send / keep) ──
// Builds clean HTML and uploads it to Drive as a Google Doc (Drive converts
// HTML → editable Doc). Uses drive.file scope (the app owns the new file).
async function exportReportGoogleDoc() {
  if (_repStillWorking()) return;   // v0.9.1966
  var type = (document.getElementById('report-type') || {}).value || 'insurance';
  if (!accessToken) { showToast('Please sign in first.', 4000, true); return; }
  _repBtnBusy('Creating the Google Doc\u2026');
  // v0.9.2047 (known-problems sweep): the Doc takes seconds to make; a window
  // opened after that wait is refused on iPhone (the Doc was made, nothing
  // opened). The tab opens inside the tap and is pointed at the Doc when ready.
  var _gdTab = rrOpenLater();
  try {
    var html = _reportToHTML(type);
    // v0.9.1966: the report's real name (Contacts was titled "Want-Upgrade-Parts") + date AND time
    var title = (typeof _repTitleOf === 'function') ? _repTitleOf(type) : 'Collection Report';
    title += ' — ' + new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
      + ' ' + new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    var boundary = '----rr' + Date.now();
    var _folderId = null; try { _folderId = await _ensurePastReports(); } catch (e) {}
    var meta = { name: title, mimeType: 'application/vnd.google-apps.document' };
    if (_folderId) meta.parents = [_folderId];
    var body = '--' + boundary + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' +
      JSON.stringify(meta) + '\r\n--' + boundary + '\r\nContent-Type: text/html; charset=UTF-8\r\n\r\n' +
      html + '\r\n--' + boundary + '--';
    var res = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + accessToken, 'Content-Type': 'multipart/related; boundary=' + boundary },
      body: body
    });
    var d = await res.json();
    if (d.error || !d.webViewLink) throw new Error((d.error && d.error.message) || 'create failed');
    _repBtnDone('Google Doc created \u2014 and kept in Past reports');
    _gdTab.go(d.webViewLink);
  } catch (e) { _gdTab.drop(); console.error('[Report GoogleDoc]', e); showToast(rrSaveError(e, 'the Google Doc', { kept: false }), 6000, true); _repBtnDone(); }
}

// Build clean (light-themed) HTML for the Doc from the current report.
function _reportToHTML(type) {
  var sym = (typeof _currencySymbol === 'function') ? _currencySymbol() : '$';
  var esc = function (v) { return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
  if (type === 'insurance') {
    var items = _repOwnedItems();
    var owner = (typeof rrUserName === 'function') ? rrUserName() : ((state.user && state.user.name) ? state.user.name : '');   // v0.9.1920
    var dateStr = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
    var totalWorth = 0; items.forEach(function (pd) { totalWorth += parseFloat(pd.userEstWorth || 0) || 0; });
    var rows = items.map(function (pd) {
      var m = rrOwnShown(findMaster(pd.itemNum, pd.variation, pd) || {}, pd);
      var desc = m.roadName || m.description || m.itemType || '';
      var val = pd.userEstWorth ? sym + parseFloat(pd.userEstWorth).toLocaleString() : '—';
      return '<tr><td>' + esc(pd.itemNum) + '</td><td>' + esc(desc) + '</td><td>' + esc((typeof rrVarWithKw === 'function' ? rrVarWithKw(pd) : pd.variation) || '—') +
        '</td><td>' + esc(pd.condition || '—') + '</td><td>' + esc(pd.hasBox || '—') + '</td><td>' + esc(val) + '</td></tr>';
    }).join('');
    return '<html><body style="font-family:Arial,sans-serif;color:#111">' +
      '<h1 style="margin-bottom:2px">Model Train Collection — Insurance Documentation</h1>' +
      '<p style="color:#555;margin-top:0">Prepared for scheduled-coverage submission</p>' +
      '<p><b>Owner:</b> ' + esc(owner || '—') + ' &nbsp; <b>Generated:</b> ' + esc(dateStr) +
      ' &nbsp; <b>Items:</b> ' + items.length + ' &nbsp; <b>Total Estimated Worth:</b> ' + sym + Math.round(totalWorth).toLocaleString() + '</p>' +
      '<table border="1" cellspacing="0" cellpadding="5" style="border-collapse:collapse;width:100%;font-size:11px">' +
      '<thead><tr style="background:#eee"><th>Item #</th><th>Description</th><th>Variation #</th><th>Condition</th><th>Box</th><th>Value</th></tr></thead>' +
      '<tbody>' + rows + '</tbody></table>' +
      (items.some(function (pd) { return Object.keys(rrOwnMarks(pd)).length; }) ? '<p style="font-size:11px">' + esc(RR_OWN_WORDS.printed) + '</p>' : '') +
      '<p style="font-size:11px;color:#444;margin-top:18px;font-style:italic">I certify that the items listed above represent my personal model train collection as of the date shown. Values are estimated for insurance purposes only and do not constitute a professional appraisal.</p>' +
      '<p style="margin-top:36px">_____________________________ &nbsp;&nbsp;&nbsp;&nbsp; _________________</p>' +
      '<p>Owner signature &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; Date</p>' +
      '<p style="font-size:10px;color:#888">Note: item photos are included in the PDF version of this report.</p>' +
      '</body></html>';
  }
  // Generic: rebuild from the rendered table.
  var thead = document.getElementById('report-thead'), tbody = document.getElementById('report-tbody');
  var heads = [].slice.call(thead.querySelectorAll('th')).map(function (t) { return '<th>' + esc(t.textContent.trim()) + '</th>'; }).join('');
  var rws = [].slice.call(tbody.querySelectorAll('tr')).map(function (tr) {
    return '<tr>' + [].slice.call(tr.querySelectorAll('td')).map(function (td) { return '<td>' + esc(td.textContent.trim()) + '</td>'; }).join('') + '</tr>';
  }).join('');
  var title = _repTitleOf(type);
  return '<html><body style="font-family:Arial,sans-serif;color:#111"><h1>' + title + '</h1>' +
    '<table border="1" cellspacing="0" cellpadding="5" style="border-collapse:collapse;width:100%;font-size:11px">' +
    '<thead><tr style="background:#eee">' + heads + '</tr></thead><tbody>' + rws + '</tbody></table>' + (document.getElementById('rep-own-note') ? '<p style="font-size:11px">' + esc(RR_OWN_WORDS.printed) + '</p>' : '') + '</body></html>';
}

// ── Print: the report on its OWN white page, never the app ──────────────────
// 2026-11-02 (hand-test T-2026-10-31-02 FAILED — the print preview carried the
// app's left menu and buttons; [stated] Brad "yes" to this plan): window.print()
// on the app sent EVERYTHING to the printer and relied on @media print rules to
// hide each menu, button and pop-up — any new one leaked onto the paper, and
// the Reports list printed as page 1. Now the report area of the preview is
// COPIED onto a page of its own in a new tab (opened inside the tap, so no
// pop-up blocker and no iPhone refusal — rrOpenLater) and THAT page is printed.
// The app never reaches the printer. Words + paper look: RR_REPORT_PRINT
// (config.js). The Gift list prints the same way (gift-list.js rrGiftPrint).
var _repPrinting = false;
function _repPrintEsc(v) { return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
// The whole print page, as a string, from the report area on screen.
function _repPrintHtml() {
  var P = window.RR_REPORT_PRINT || {};
  var type = (document.getElementById('report-type') || {}).value || 'insurance';
  var tEl = document.getElementById('rep-prev-title');
  var title = (tEl && tEl.textContent.trim()) || ((typeof _repTitleOf === 'function') ? _repTitleOf(type) : '') || 'Report';
  var wrap = (typeof _repTableWrap === 'function') ? _repTableWrap() : null;
  var box = document.createElement('div');
  if (wrap) [].slice.call(wrap.childNodes).forEach(function (n) { box.appendChild(n.cloneNode(true)); });
  // The copy has the same elements in the same order as the original, so the
  // original tells the copy what was hidden on screen and which picture it shows.
  var orig = wrap ? wrap.querySelectorAll('*') : [], copy = box.querySelectorAll('*');
  var drop = [];
  for (var i = 0; i < copy.length && i < orig.length; i++) {
    var o = orig[i], c = copy[i];
    var hidden = false;
    try { hidden = getComputedStyle(o).display === 'none'; } catch (e) { hidden = !!(o.style && o.style.display === 'none'); }
    if (hidden) { drop.push(c); continue; }
    if (c.tagName === 'IMG') { var s = o.currentSrc || o.src || ''; if (s) c.setAttribute('src', s); c.removeAttribute('loading'); c.removeAttribute('srcset'); }
  }
  drop.forEach(function (c) { if (c.parentNode) c.parentNode.removeChild(c); });
  [].slice.call(box.querySelectorAll(P.strip || 'button, input, select, textarea, script')).forEach(function (c) { if (c.parentNode) c.parentNode.removeChild(c); });
  // no on-click (or any on-…) survives onto the print page
  [].slice.call(box.querySelectorAll('*')).forEach(function (c) {
    [].slice.call(c.attributes).forEach(function (a) { if (/^on/i.test(a.name)) c.removeAttribute(a.name); });
  });
  // A report with its own heading (the Insurance report) keeps it; any other
  // gets its name and the day it was printed.
  var ownHead = !!box.querySelector('.ins-report-header');
  var when = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  var head = ownHead ? '' : '<h1 class="rp-title">' + _repPrintEsc(title) + '</h1><div class="rp-when">' + _repPrintEsc((P.printed || 'Printed') + ' ' + when) + '</div>';
  return '<!doctype html><html><head><meta charset="utf-8"><title>' + _repPrintEsc(title + ' — ' + when) + '</title>'
    + '<style>' + (P.css || '') + '</style></head><body class="rr-report-print">' + head + box.innerHTML + '</body></html>';
}
// Wait (up to 8 s) for the print page's pictures, so the photos are on the paper.
function _repPrintPhotosIn(doc) {
  return new Promise(function (done) {
    var t0 = Date.now();
    (function look() {
      var imgs = [].slice.call((doc && doc.images) || []);
      if (imgs.every(function (im) { return im.complete; }) || Date.now() - t0 > 8000) return done();
      setTimeout(look, 150);
    })();
  });
}
async function printReportWithPhotos() {
  if (_repStillWorking()) return;   // v0.9.1966
  if (_repPrinting) return;         // a second tap while the first is still making the page
  var P = window.RR_REPORT_PRINT || {};
  var t = (typeof rrOpenLater === 'function') ? rrOpenLater() : { tab: window.open('', '_blank'), drop: function () {} };   // INSIDE the tap
  if (!t.tab) { showToast(P.blocked || 'Allow pop-ups for this site and press Print again.', 6000, true); return; }
  _repPrinting = true;
  try {
    try {
      t.tab.document.open();
      t.tab.document.write('<!doctype html><html><head><meta charset="utf-8"><title>Report</title></head><body style="font-family:Arial,sans-serif;padding:24px;color:black;background:white">' + _repPrintEsc(P.making || 'Getting your report ready to print…') + '</body></html>');
      t.tab.document.close();
    } catch (e) {}
    var type = (document.getElementById('report-type') || {}).value || 'insurance';
    if (type === 'insurance') {
      _repBtnBusy('Loading photos for printing…', 0, 1);
      try {
        var items = _repOwnedItems();
        await _repPreloadPhotos(items, function (d, n) { _repBtnBusy('Loading photos for printing — ' + d + ' of ' + n, d, n); });
        // Force the on-screen insurance thumbnails to (re)load, then copy them.
        if (typeof buildReport === 'function') buildReport();
        await new Promise(function (r) { setTimeout(r, 1800); });
      } catch (e) { /* print anyway */ }
      _repBtnDone();
    }
    var html = _repPrintHtml();
    t.tab.document.open();
    t.tab.document.write(html);
    t.tab.document.close();
    await _repPrintPhotosIn(t.tab.document);
    try { t.tab.focus(); t.tab.print(); } catch (e) {}
  } catch (e) {
    console.error('[Report print]', e);
    try { t.drop(); } catch (e2) {}
    showToast(P.failed || 'The print page could not be made — try again.', 5000, true);
  } finally {
    _repPrinting = false;
  }
}

// ── History archive: save a dated copy of every export to Drive "Past reports" ──
var _pastReportsFolder = null;
async function _ensurePastReports() {
  if (_pastReportsFolder) return _pastReportsFolder;
  if (typeof driveFindOrCreateFolder !== 'function') return null;
  try { _pastReportsFolder = await driveFindOrCreateFolder('Past reports', 'root'); } catch (e) { console.warn('[Past reports] folder:', e); _pastReportsFolder = null; }
  return _pastReportsFolder;
}
async function _archiveBlob(blob, name, mime) {
  try {
    if (!accessToken || !blob) return;
    var folderId = await _ensurePastReports();
    if (!folderId) return;
    var meta = JSON.stringify({ name: name, parents: [folderId] });
    var form = new FormData();
    form.append('metadata', new Blob([meta], { type: 'application/json' }));
    form.append('file', new Blob([blob], { type: mime || 'application/octet-stream' }));
    var res = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id', {
      method: 'POST', headers: { Authorization: 'Bearer ' + accessToken }, body: form
    });
    if (!res.ok) console.warn('[Past reports] archive refused:', res.status);   // v0.9.1962: a refusal is not a save
  } catch (e) { console.warn('[Past reports] archive failed:', e); }
}
// ══ v0.9.1962 — PAST REPORTS, inside the app ═══════════════════════════════
// Brad: "on the reports, we need to keep past reports so that we can send those
// quickly". Every export was already filed in the Drive folder — but the button
// only opened Drive, and nothing in the app could list or send one. This lists
// the folder newest first; each report can be Sent (the device's share menu,
// with the file attached — the route Share as images uses), Opened or
// Downloaded. A Google Doc is sent and downloaded as a PDF.
var REP_EMAIL_MAX_BYTES = 25 * 1024 * 1024;   // Gmail's attachment limit
var _pastReportFile = {};   // id -> File, loaded by Send and shared on the next tap
function _repFmtSize(n) {
  n = parseInt(n, 10) || 0;
  if (!n) return '';
  return n >= 1048576 ? (Math.round(n / 104857.6) / 10) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
}
function _repIsDoc(f) { return f && f.mimeType === 'application/vnd.google-apps.document'; }
async function _repPastList() {
  var id = await _ensurePastReports();
  if (!id) throw new Error('no folder');
  var q = encodeURIComponent("'" + id + "' in parents and trashed=false");
  var r = await driveRequest('GET', '/files?q=' + q + '&orderBy=createdTime desc&pageSize=200&fields=files(id,name,mimeType,createdTime,size,webViewLink)');
  return { folderId: id, files: (r && r.files) || [] };
}
async function _openPastReports() {
  var old = document.getElementById('rep-past-ov'); if (old) old.remove();
  var ov = document.createElement('div');
  ov.id = 'rep-past-ov';
  ov.style.cssText = 'position:fixed;inset:0;z-index:9500;background:var(--scrim);display:flex;align-items:center;justify-content:center;padding:1rem';
  ov.innerHTML = '<div style="background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:1.1rem;width:100%;max-width:620px;max-height:85vh;max-height:85dvh;display:flex;flex-direction:column">' +
      '<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:0.4rem">' +
        '<strong style="font-size:1.1rem;color:var(--text)">Past reports</strong>' +
        '<button data-close onclick="document.getElementById(\'rep-past-ov\').remove()" aria-label="Close" style="background:none;border:none;color:var(--text-dim);font-size:1.35rem;cursor:pointer;line-height:1">\u2715</button>' +
      '</div>' +
      '<div style="font-size:0.8rem;color:var(--text-dim);margin-bottom:0.7rem">Every report you export is kept here, newest first. Send one straight from this list.</div>' +
      '<div id="rep-past-list" style="overflow-y:auto;min-height:0;flex:1"><div style="padding:1rem;color:var(--text-dim);font-size:0.85rem">Loading your past reports\u2026</div></div>' +
      '<div id="rep-past-foot" style="margin-top:0.6rem;font-size:0.75rem;color:var(--text-dim)"></div>' +
    '</div>';
  document.body.appendChild(ov);
  if (typeof rrDismissGuard === 'function') rrDismissGuard(ov);
  var list = document.getElementById('rep-past-list');
  try {
    var got = await _repPastList();
    var foot = document.getElementById('rep-past-foot');
    if (foot) foot.innerHTML = '<a href="https://drive.google.com/drive/folders/' + got.folderId + '" target="_blank" rel="noopener" style="color:var(--t-link)">Open the folder in Google Drive</a>';
    if (!list) return;
    if (!got.files.length) { list.innerHTML = '<div style="padding:1rem;color:var(--text-dim);font-size:0.85rem">No past reports yet \u2014 export a report (PDF, Google Doc or CSV) and it will be kept here.</div>'; return; }
    var b = 'padding:0.38rem 0.7rem;border-radius:8px;border:1px solid var(--border);background:var(--surface2);color:var(--text-mid);font-family:var(--font-body);font-size:0.8rem;font-weight:600;cursor:pointer';
    list.innerHTML = got.files.map(function (f) {
      var when = ''; try { when = new Date(f.createdTime).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) + ' \u00b7 ' + new Date(f.createdTime).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }); } catch (e) {}
      var big = !_repIsDoc(f) && (parseInt(f.size, 10) || 0) > REP_EMAIL_MAX_BYTES;
      var fid = String(f.id).replace(/[^A-Za-z0-9_-]/g, '');
      return '<div data-pastrep="' + fid + '" style="display:flex;align-items:center;gap:0.6rem;padding:0.6rem 0.2rem;border-bottom:1px solid var(--border);flex-wrap:wrap">' +
        '<div style="flex:1;min-width:180px">' +
          '<div style="font-weight:700;color:var(--text);font-size:0.9rem;word-break:break-word">' + _repEsc(f.name) + '</div>' +
          '<div style="font-size:0.74rem;color:var(--text-dim)">' + _repEsc(when) + (f.size ? ' \u00b7 ' + _repFmtSize(f.size) : '') + (_repIsDoc(f) ? ' \u00b7 Google Doc (sent as a PDF)' : '') + '</div>' +
          (big ? '<div style="font-size:0.74rem;color:var(--warn);margin-top:2px">Too big to email (over 25 MB) \u2014 export a fresh copy; new ones are much smaller.</div>' : '') +
        '</div>' +
        '<div style="display:flex;gap:0.35rem;flex-wrap:wrap">' +
          (big ? '' : '<button data-pastsend="' + fid + '" onclick="_repPastSend(\'' + fid + '\')" style="' + b + ';border-color:var(--accent);color:var(--accent)">Send</button>') +
          '<button onclick="_repPastOpen(\'' + fid + '\')" style="' + b + '">Open</button>' +
          '<button onclick="_repPastDownload(\'' + fid + '\')" style="' + b + '">Download</button>' +
          // v0.9.1966 (Brad: "no way to delete past reports from here")
          '<button data-pastdel="' + fid + '" onclick="_repPastDelete(\'' + fid + '\')" style="' + b + ';color:var(--t-red)">Delete</button>' +
        '</div>' +
      '</div>';
    }).join('');
    _repPastFiles = {}; got.files.forEach(function (f) { _repPastFiles[String(f.id).replace(/[^A-Za-z0-9_-]/g, '')] = f; });
  } catch (e) {
    console.warn('[Past reports] list failed:', e);
    if (list) list.innerHTML = '<div style="padding:1rem;color:var(--t-red);font-size:0.85rem">Could not load your past reports \u2014 check your connection and try again.</div>';
  }
}
var _repPastFiles = {};
// The report as a File: a PDF/CSV as it is, a Google Doc exported to PDF.
async function _repPastFetchFile(f) {
  var tok = accessToken || localStorage.getItem('lv_token');
  var doc = _repIsDoc(f);
  var url = 'https://www.googleapis.com/drive/v3/files/' + f.id + (doc ? '/export?mimeType=application/pdf' : '?alt=media');
  var res = await fetch(url, { headers: { Authorization: 'Bearer ' + tok } });
  if (!res.ok) throw new Error('drive ' + res.status);
  var blob = await res.blob();
  var name = doc ? (f.name + '.pdf') : f.name;
  var type = doc ? 'application/pdf' : (f.mimeType || blob.type || 'application/octet-stream');
  return new File([blob], name, { type: type });
}
function _repSaveFile(file) {
  var u = URL.createObjectURL(file), a = document.createElement('a');
  a.href = u; a.download = file.name; a.click();
  setTimeout(function () { URL.revokeObjectURL(u); }, 5000);
}
// Send: load the file, then share it from a FRESH tap — loading uses up the
// tap that started it, and a share menu only opens from a tap (the same
// two-step Share as images uses). Where files cannot be shared, it is saved
// to downloads to attach instead.
async function _repPastSend(fid) {
  var f = _repPastFiles[fid]; if (!f) return;
  var btn = document.querySelector('[data-pastsend="' + fid + '"]');
  var ready = _pastReportFile[fid];
  if (ready) {
    try { await navigator.share({ files: [ready], title: f.name, text: f.name }); }
    catch (e) { if (!(e && e.name === 'AbortError')) { _repSaveFile(ready); showToast('Saved to your downloads \u2014 attach it to your email or text', 4500); } }
    return;
  }
  if (btn) { btn.disabled = true; btn.textContent = 'Getting it\u2026'; }
  try {
    var file = await _repPastFetchFile(f);
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      _pastReportFile[fid] = file;
      if (btn) { btn.disabled = false; btn.textContent = 'Tap to send'; btn.style.background = 'var(--accent)'; btn.style.color = 'var(--on-accent)'; }
    } else {
      _repSaveFile(file);
      showToast('Saved to your downloads \u2014 attach it to your email or text', 4500);
      if (btn) { btn.disabled = false; btn.textContent = 'Send'; }
    }
  } catch (e) {
    console.warn('[Past reports] send failed:', e);
    showToast('Could not get that report from Google Drive \u2014 try again.', 4500, true);
    if (btn) { btn.disabled = false; btn.textContent = 'Send'; }
  }
}
// v0.9.1966: the same Drive trash every other delete in the app uses — asked
// first, recoverable for about 30 days.
async function _repPastDelete(fid) {
  var f = _repPastFiles[fid]; if (!f) return;
  if (!(await appConfirm('Delete \u201c' + f.name + '\u201d? It goes to your Google Drive trash, recoverable for about 30 days.',
        { title: 'Delete report', ok: 'Delete', cancel: 'Keep it', danger: true }))) return;
  try {
    await driveRequest('PATCH', '/files/' + f.id, { trashed: true });
  } catch (e) {
    console.warn('[Past reports] delete failed:', e);
    showToast('Could not delete that report \u2014 try again.', 4500, true);
    return;
  }
  delete _repPastFiles[fid]; delete _pastReportFile[fid];
  var row = document.querySelector('[data-pastrep="' + fid + '"]'); if (row) row.remove();
  var list = document.getElementById('rep-past-list');
  if (list && !list.querySelector('[data-pastrep]')) list.innerHTML = '<div style="padding:1rem;color:var(--text-dim);font-size:0.85rem">No past reports left.</div>';
  showToast('Report deleted (in your Drive trash for about 30 days)', 3000);
}
function _repPastOpen(fid) {
  var f = _repPastFiles[fid]; if (!f) return;
  window.open(f.webViewLink || ('https://drive.google.com/file/d/' + f.id + '/view'), '_blank', 'noopener');
}
async function _repPastDownload(fid) {
  var f = _repPastFiles[fid]; if (!f) return;
  try { _repSaveFile(_pastReportFile[fid] || await _repPastFetchFile(f)); }
  catch (e) { console.warn('[Past reports] download failed:', e); showToast('Could not download that report \u2014 try again.', 4500, true); }
}

if (typeof window !== 'undefined') {
  window.exportReportPDF = exportReportPDF;
  window._openPastReports = _openPastReports;
  window._repPastSend = _repPastSend; window._repPastOpen = _repPastOpen; window._repPastDownload = _repPastDownload; window._repPastDelete = _repPastDelete;
  window._repStampName = _repStampName;
  window._repShrinkDataUrl = _repShrinkDataUrl;
  window._archiveBlob = _archiveBlob;
  window.exportReportGoogleDoc = exportReportGoogleDoc;
  window.printReportWithPhotos = printReportWithPhotos;
  window._repPrintHtml = _repPrintHtml;
}
