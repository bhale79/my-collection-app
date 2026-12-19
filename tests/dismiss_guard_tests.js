// ════════════════════════════════════════════════════════════════════════
// dismiss_guard_tests.js — v0.9.1786
//
// [stated] Brad, on the "Edit want details" dialog, with a screenshot showing
// a condition target of 7, a priority of High and a max price of 150:
//
//     "if you click outside of the box it disappears."
//
// …and, after v0.9.1785 supposedly fixed it:
//
//     "nope, still does it."
//
// ⚠ v1785 GUARDED THE WRONG THING, AND THAT IS THE LESSON HERE. It asked
// before discarding CHANGES and closed silently when nothing had been touched
// — on the reasoning that there was nothing to lose. But the dialog opens with
// the saved values already in it, so opening it and clicking away still made
// it vanish. He reported the dialog VANISHING; the fix addressed losing edits,
// which is a narrower thing. **He described a symptom; I fixed my theory of
// the cause and never checked the theory against him.**
//
// [stated] Asked directly, he answered: "never close if you pick outside."
//
// So the rule has no conditions in it now: a backdrop click does NOTHING.
// Cancel, Save, the ✕, or the device Back button. A rule that depends on
// whether the app thinks you touched something is a rule you cannot trust.
//
// ⚠ AND THE COUNT WAS WRONG FOUR TIMES BEFORE IT WAS RIGHT: a line-window
// said ELEVEN overlays, a tighter slice said THREE, whole function bodies said
// SIX, widening to every file found FIFTEEN. A heuristic that has not been
// checked against the source is a guess.
//
// Section D plants an offender for every rule.
// ════════════════════════════════════════════════════════════════════════
const fs = require('fs');
const path = require('path');

const APPDIR = path.join(__dirname, '..', 'app');
const IX = fs.readFileSync(path.join(APPDIR, 'index.html'), 'utf8');
const APP = fs.readFileSync(path.join(APPDIR, 'app.js'), 'utf8');

let pass = 0, fail = 0;
function ok(name, cond, detail) {
  if (cond) { pass++; console.log('  PASS  ' + name); }
  else { fail++; console.log('  FAIL  ' + name + (detail ? '  -> ' + detail : '')); }
}
function section(t) { console.log('\n== ' + t + ' =='); }

const gi = APP.indexOf('window.rrDismissGuard = function');
const ge = APP.indexOf('\n};', gi);
const GUARD = gi < 0 ? null : APP.slice(gi, ge + 3);

// ── a DOM small enough to be honest about what it stands for ─────────────
function mkEl(tag, attrs) {
  return Object.assign({
    tagName: (tag || 'div').toUpperCase(), children: [], _l: {},
    value: '', checked: false, type: 'text',
    addEventListener(k, f) { (this._l[k] = this._l[k] || []).push(f); },
    appendChild(c) { this.children.push(c); c.parentNode = this; return c; },
    remove() { this._removed = true; },
    fire(k, ev) { (this._l[k] || []).forEach(f => f(ev)); },
  }, attrs || {});
}
function build(src) {
  const wired = [];
  const BackStack = { wire: function (ov) { wired.push(ov); } };
  const win = { BackStack: BackStack };
  const guard = new Function('window', 'BackStack',
    (src || GUARD) + '\nreturn window.rrDismissGuard;')(win, BackStack);
  return { guard, wired };
}
function ev(target) {
  const e = { target: target, _stopped: false, _prevented: false };
  e.stopPropagation = function () { e._stopped = true; };
  e.preventDefault = function () { e._prevented = true; };
  return e;
}

// ════════════════════════════════════════════════════════════════════════
section('A. The helper ships, and it is ONE helper');
ok('rrDismissGuard ships on window', !!GUARD && /window\.rrDismissGuard/.test(APP));
ok('the dead v1785 helpers are GONE, not left lying around',
   !/function rrAskDiscard\(/.test(APP) && !/function rrSnapshot\(/.test(APP)
   && !/function rrFieldsOf\(/.test(APP));
if (!GUARD) { console.log('\ncannot continue'); process.exit(1); }

// ════════════════════════════════════════════════════════════════════════
section('B. An outside click does NOTHING. No conditions.');
{
  const { guard } = build();
  const ov = mkEl('div');
  guard(ov);
  const e = ev(ov);
  ov.fire('click', e);
  ok('a backdrop click does not close an untouched dialog — THE BUG BRAD REPORTED',
     ov._removed !== true);
  ok('…and the click is swallowed, not passed on underneath', e._stopped === true);
}
{
  // the v1785 behaviour must NOT come back in any form: no snapshot, no ask
  const { guard } = build();
  const ov = mkEl('div');
  const inp = mkEl('input', { value: '7' });
  ov.appendChild(inp);
  guard(ov);
  inp.value = '150';                      // typed
  ov.fire('click', ev(ov));
  ok('a CHANGED dialog also stays open — same rule, no special case',
     ov._removed !== true);
  inp.value = '7';                        // typed back to the original
  ov.fire('click', ev(ov));
  ok('…and so does one typed back to its original value', ov._removed !== true);
}
{
  const { guard } = build();
  const ov = mkEl('div');
  const card = mkEl('div');
  ov.appendChild(card);
  guard(ov);
  const e = ev(card);
  ov.fire('click', e);
  ok('a click INSIDE the dialog is left completely alone',
     ov._removed !== true && e._stopped === false);
}
{
  const { guard } = build();
  const ov = mkEl('div');
  guard(ov); guard(ov);
  ok('guarding twice attaches ONE handler', (ov._l.click || []).length === 1);
}
ok('the guard holds no snapshot, no comparison and no prompt',
   !/rrSnapshot|rrAskDiscard|opened/.test(GUARD), 'v1785 logic is still in there');

// ════════════════════════════════════════════════════════════════════════
section('C. The device Back button still gets you out');
{
  const { guard, wired } = build();
  const ov = mkEl('div');
  guard(ov);
  ok('every guarded overlay wires through BackStack', wired.length === 1 && wired[0] === ov);
}

// ════════════════════════════════════════════════════════════════════════
section('D. EVERY guarded overlay has a visible way OUT');
// This is the check that makes "never close" safe. Without a Cancel, a Done,
// a Close or an ✕, "never close on a backdrop click" would TRAP the user —
// far worse than the bug it fixes.
//
// ⚠ It decodes \uXXXX first. The ✕ on pickItemForUpgrade is written '✕'
// in source, and a first pass at this check read the raw text, reported "NO
// WAY OUT", and very nearly had a button added to a dialog that already had
// one. Same escape-decoding trap as the tap-target scan in v0.9.1777.
function decode(s) {
  return s.replace(/\\u([0-9a-fA-F]{4})/g, function (_, h) {
    return String.fromCharCode(parseInt(h, 16));
  });
}
// v0.9.1790: AND IT RESOLVES A LABEL HELD IN A COPY CONSTANT.
//
// _partsChooser's way out is `PARTS_COPY.cancel`, and PARTS_COPY.cancel is
// 'Cancel'. Reading the raw source, this scan saw no Cancel and called a
// perfectly escapable dialog a trap — the third time the same lesson has
// arrived: the scan reads TEXT, and the text is not always the thing. First
// the ✕ written as ✕ (v1777, again in v1786), now a label behind a
// constant.
//
// Only a key defined EXACTLY ONCE in the file is resolved. A name defined
// twice with different values would otherwise let a wrong substitution turn a
// real trap into a pass, which is the dangerous direction to be wrong in.
function resolveCopy(slice, fileSrc) {
  return slice.replace(/\b[A-Z][A-Z0-9_]*\.(\w+)\b/g, function (whole, key) {
    const hits = fileSrc.match(new RegExp('\\b' + key + ":\\s*'([^']*)'", 'g')) || [];
    if (hits.length !== 1) return whole;
    return (hits[0].match(/'([^']*)'/) || [null, whole])[1];
  });
}
// v0.9.1788: a leading glyph is normal on a back button ("← Back"), and the
// old pattern demanded the word sit flush against the '>'. It would have
// called the new Maintenance task card a trap while it had a Back button in
// plain sight.
// v0.9.1791: `data-close` counts. The dashboard's card-help pop-up says
// "Got it" on a button marked data-close="1" — a way out declared in the
// markup, which is stronger evidence than a word the scan happens to know.
const WAYS = /(>\s*[^<A-Za-z]{0,3}\s*(Cancel|Close|Done|Not now|Back|Skip)\b)|data-close|×|&times;|✕|✖|╳/i;
// v0.9.1788: EVERY app file, not a list of seven.
//
// The list was hand-written in v1786 and named only the files that had guarded
// overlays THAT DAY. A guard added anywhere else — as v1788 did, in
// maintenance.js — got no way-out check at all, which is the one check that
// makes "never close on an outside click" safe rather than a trap. A
// hand-kept list of files to scan is the same mistake as a hand-typed version
// number: it is correct only until the next change.
const FILES = fs.readdirSync(APPDIR).filter(f => f.endsWith('.js')).sort();
let sites = 0, trapped = [];
FILES.forEach(function (f) {
  const src = fs.readFileSync(path.join(APPDIR, f), 'utf8');
  const lines = src.split('\n');
  lines.forEach(function (ln, i) {
    if (!/rrDismissGuard\(/.test(ln)) return;
    sites++;
    let st = i; for (let j = i; j >= 0; j--) if (lines[j] && !/^\s/.test(lines[j])) { st = j; break; }
    let en = lines.length; for (let j = i; j < lines.length; j++) if (/^\}/.test(lines[j])) { en = j; break; }
    let body = lines.slice(st, en).join('\n');
    // v0.9.1791: an overlay built in index.html and only FETCHED here. The
    // slice holds `getElementById('identify-modal')` and no markup at all, so
    // the scan called two perfectly escapable sheets traps. Follow the id.
    if (!WAYS.test(resolveCopy(decode(body), src))) {
      (body.match(/getElementById\('([^']+)'\)/g) || []).forEach(function (g) {
        const id = g.match(/'([^']+)'/)[1];
        const at = IX.indexOf('id="' + id + '"');
        if (at >= 0) body += '\n' + IX.slice(at, at + 4000);
      });
    }
    // config.js's bindOverlayClose is the shared HELPER, not an overlay — it
    // has no markup by definition. Its own assertion below is that it
    // delegates to the guard and closes nothing.
    if (f === 'config.js' && /bindOverlayClose/.test(body)) return;
    // v0.9.1932: "Which account?" has no Cancel ON PURPOSE — there is no third
    // answer; its two buttons ("Use <new>" / "Go back to <old>") are the ways out.
    if (f === 'app-auth.js' && /rr-account-hold/.test(body) && /data-acct="use"/.test(body) && /data-acct="back"/.test(body)) return;
    if (!WAYS.test(resolveCopy(decode(body), src))) trapped.push(f + ':' + (i + 1));
  });
});
ok('every guarded overlay offers Cancel / Done / Close / ✕', trapped.length === 0,
   trapped.join(', '));
// v1786 pinned 15 across seven named files; v1788 scans every app file and
// adds the Maintenance task card. The pin is here so the next change to this
// number has to be a decision, not a drift.
// v1786 pinned 15 across seven named files; v1788 scanned every file and
// added the Maintenance task card; v1790 guarded the fourteen read-only
// overlays too, so there is now ONE rule with no exceptions in it.
// v0.9.1813: 41 — the Help Center's "Using more than one device" card (tutorial.js).
// v0.9.1821: 40 — the dead _upgradeGotItOldStart (no caller) and its overlay are gone.
// v0.9.1858: 41 — the Maintenance card's Add-task pop-up (maint-addtask-pop, maintenance.js).
// v0.9.1863: 42 — Preferences → Sub Types (st-setup-modal, prefs.js).
// v0.9.1897: 43 — the Lionel Service Manual viewer (maint-sm-viewer, maintenance.js).
// v0.9.1898: 44 — the Parts diagrams pop-up beside Need-a-part (maint-diagrams-pop, maintenance.js).
// v0.9.1930: 45 — "Add a picture first" asks where the picture is (wiz-picfirst-choose, wizard.js).
// v0.9.1932: 46 — "Which account?" (rr-account-hold, app-auth.js).
// v0.9.1936: 47 — the Google Photos waiting panel (rr-gp-wait, drive.js).
// v0.9.1944: 48 — the Record sale box (rr-sale-dlg, app-pages.js rrSaleDetailsDialog).
// v0.9.1962: 49 — the Past reports list (rep-past-ov, report-export.js _openPastReports).
// v0.9.1966: 50 — "Generating your report" (rep-gen-ov, report-export.js _repProgOv).
// v0.9.2020: 52 — Scan to Shelve's camera screen (rr-shelve) and its question box (rr-shelve-ask, scan-shelve.js).
// v0.9.2023: 53 — the label-printing screen (rr-shelve-print, scan-shelve.js).
// v0.9.2025: 54 — "Add a piece to No. X" (rr-add-piece, app-collection.js rrAddPieceOpen).
// v0.9.2027: 55 — Help → Terms and what they mean (rr-terms, tutorial.js rrTermsOpen).
// v0.9.2038: 57 — the Maintenance panel (maint-overlay) and Need a part
// (maint-parts-pop, maintenance.js): the device Back button closes them now (C21).
// v0.9.2042: 58 — "Asking prices" fill-in (rr-fsfill, app-pages.js rrFsPriceFill),
// which closed on an outside click since v0.9.1541 and lost the typed prices.
// v0.9.2071: 59 — the collections screens (rr-coll-menu / rr-coll-new / rr-coll-details,
// collections-ui.js _dialog): one guarded helper call for all three.
// giftlist: 60 — the Gift list screen (gift-ov, gift-list.js rrGiftOpen): Back closes it, an outside tap does not.
// 2026-11-03 (group_existing): 62 — the owned-item picker (rr-owned-picker, app-collection.js
// rrOwnedPickerOpen) and the set walk's "you already have one" question (rr-set-owned-ask,
// rrSetOwnedPieceAsk): Back = Cancel on the first, Back = "add another copy" on the second.
// 2026-11-08 (R7 listlayout): 63 — the ⋯ sheet of the list cards and rows (rr-list-menu,
// app-pages.js rrListMenu): Cancel (data-close) and Back close it, an outside tap does not.
// TRR Pro — Capture: 66 — a captured item's card (rr-capture-card), the Capture screen (rr-capture)
// and Print blank labels (rr-capture-blank), capture.js: Back closes each, an outside tap does not.
// TRR Pro — Google's file picker (Release 9 Step 1): 67 — the proof report (rr-picker-proof,
// drive-picker.js): Close / ✕ and Back close it, an outside tap does not.
// TRR Pro staff PINs: 69 — the PIN screen (rr-staff-pin: Back does nothing, nothing behind it may be used)
// and the Staff screen (rr-staff-admin: ✕ and Back close it).
// 2026-11-11 (photoview): 70 — the photo viewer (rr-photo-view, app-collection.js rrPhotoView):
// Close and Back close it, a tap beside the picture does not.
// 2026-11-13 (staffownerfix): 71 — "Reset an Owner's PIN" (rr-staff-reset, staff.js _resetShell):
// ✕ and Back close it, an outside tap does not.
// 2026-11-25 (taskinbox): 70 — the task card is drawn INSIDE the Maintenance panel now (its step is
// BackStack.push/pop in _maintOpenTask/_maintCloseTask); the pop-up's own guard went with the pop-up.
// 2026-11-28 (sheetgone): 71 — "Your collection sheet is in the trash / We can't find your collection sheet"
// (rr-sheet-gone, app-data.js _rrSgScreen): ✕ / Not now and Back close it, an outside tap does not.
// 2026-11-29 (phonepicedit): 72 — the Your picture card on a phone (wiz-picfirst-edit, wizard.js
// _wizPicFirstCard): Close and Back close it, an outside tap does not.
// 2026-11-30 (swaponce): 73 — the one-time Item # / MFR # swap's pop-ups (rr-swap-once-pick / -preview,
// swap-once.js _swOverlay): Cancel, ✕ and Back close them, an outside tap does not.
// 2026-12-02 (addlink): 75 — "Add from a link" (addlink-ov, app-pages.js rrAddLinkOpen) and "Edit your
// item" (addlink-edit-ov, rrAddLinkEdit): ✕ / Cancel and Back close them, an outside tap does not.
// 2026-12-05 (giftbob): 76 — the gift list's "Text it from your phone" box on a computer (gift-text-ov,
// gift-list.js _textBox): Done and Back close it, an outside tap does not.
// 2026-12-08 (itempagetidy): 77 — the item page's drop-down menus and the photo's ⋯ menu (rr-act-menu,
// app-collection.js rrActMenuShow): ✕ Close, picking a line and Back close it, an outside tap does not.
// 2026-12-10 (worthoptional): 78 — "Items with no value entered" (rr-noworth-pop, dashboard.js
// rrNoWorthOpen): ✕, Escape, picking a row and Back close it, an outside tap does not.
// 2026-12-10 (prefstidy): 79 — "Starting values for new items" (pref-defaults-overlay, prefs.js
// _openDefaultsModal): ✕, Done and Back close it, an outside tap does not.
// 2026-12-18 (kwbook): 80 — the KW boxes (rr-kw-offer / rr-kw-ask, kw-book.js _kwBox — ONE call site for both):
// ✕, No / Yes / OK and Back close them, an outside tap does not.
ok('80 guarded call sites, and ONE helper behind them', sites === 80, String(sites));

// nobody double-wires BackStack any more — the guard does it, once
let dbl = 0;
FILES.forEach(function (f) {
  const lines = fs.readFileSync(path.join(APPDIR, f), 'utf8').split('\n');
  lines.forEach(function (ln, i) {
    const m = ln.match(/rrDismissGuard\((\w+)\)/); if (!m) return;
    let en = lines.length; for (let j = i; j < lines.length; j++) if (/^\}/.test(lines[j])) { en = j; break; }
    lines.slice(i, en).forEach(function (l2) {
      if (new RegExp('BackStack\\.wire\\(' + m[1] + '\\)').test(l2)) dbl++;
    });
  });
});
ok('no guarded overlay wires BackStack twice', dbl === 0, String(dbl));

// ── v0.9.1789: BOTH SPELLINGS, EVERY FILE, AND NO JUDGEMENT CALL ─────────
//
// THIS SCAN MISSED FOUR OVERLAYS AND I TOLD BRAD IT HAD FOUND THEM ALL.
//
// v1786 looked for ONE spelling — `e.target === x` on the same line as a
// `.remove()` — and only inside app/*.js. Four overlays wrote it the other
// way, as an inline attribute calling a named function:
//
//     onclick="if(event.target===this)_wbCloseCard()"
//
// The Workbench add-task card, the service history, the My Manuals form and
// the report preview. The first two are the same bug Brad reported, on an
// overlay carrying a form. One of them lived in index.html, which was not
// scanned at all.
//
// THE "TYPED FIELDS" CLAUSE STAYS, FOR NOW, AND HERE IS WHY IT IS WRITTEN
// DOWN RATHER THAN QUIETLY DROPPED. Removing it turns up FOURTEEN more
// overlays that close on a backdrop click — read-only popups and menus, which
// v0.9.1785 deliberately left alone on the grounds that dismissing them costs
// nothing. Brad's rule as he said it ("never close if you pick outside") has
// no such clause, so those fourteen may well want guarding too; that is a
// decision for him, not something to slip into a release about four other
// overlays. He has been asked. Until he answers, this check enforces exactly
// what v1786 promised — and now actually enforces it, in both spellings and
// in index.html, which is what it failed to do before.
const DISMISSALS = [
  { name: 'e.target === x … .remove()', re: /e\.target === ([A-Za-z_$][\w$]*)\b[\s\S]{0,40}\.remove\(\)/ },
  { name: 'inline onclick="if(event.target===this)…"', re: /event\.target\s*===\s*this/ },
];
const SCANNED = fs.readdirSync(APPDIR)
  .filter(f => f.endsWith('.js') || f.endsWith('.html')).sort();
ok('the scan reads index.html too — one of the four missed overlays lived there',
   SCANNED.indexOf('index.html') >= 0);
const OFFENDERS = [], READONLY = [];
SCANNED.forEach(function (f) {
  const lines = fs.readFileSync(path.join(APPDIR, f), 'utf8').split('\n');
  lines.forEach(function (ln, i) {
    if (/rrDismissGuard\(/.test(ln)) return;
    if (/^\s*(\/\/|\*|<!--)/.test(ln)) return;          // a comment ABOUT the pattern is not the pattern
    if (/getAttribute/.test(ln)) return;                // barcode.js tests an attribute, not identity
    if (!DISMISSALS.some(d => d.re.test(ln))) return;
    // the overlay's own source: back to the last unindented line, on to the next
    let st = i; for (let j = i; j >= 0; j--) if (lines[j] && !/^\s/.test(lines[j])) { st = j; break; }
    let en = lines.length; for (let j = i; j < lines.length; j++) if (/^\}/.test(lines[j])) { en = j; break; }
    const body = lines.slice(st, en).join('\n');
    (/<input|<select|<textarea/.test(body) ? OFFENDERS : READONLY).push(f + ':' + (i + 1));
  });
});
ok('no overlay with typed fields hand-rolls its own backdrop dismissal',
   OFFENDERS.length === 0, OFFENDERS.join(', '));
// Not a failure — a COUNT, so the fourteen cannot quietly become forty while
// the question of what to do about them is still open. If Brad says to guard
// them this number goes to 0; if he says leave them, it stays pinned here.
// v0.9.1790 — [stated] Brad, asked whether the fourteen read-only overlays
// should be guarded too "so the rule is simply clicking outside never closes
// anything": "yes". So this is now ZERO, and the rule above needs no clause
// about typed fields at all. Both checks are kept: the typed-fields one is the
// promise v1786 made, and this one is the promise it should have made.
ok('NOTHING closes on a backdrop click any more — one rule, no exceptions',
   READONLY.length === 0, READONLY.length + ': ' + READONLY.join(', '));

// ── v0.9.2042: THE ONE EXCEPTION, AND A WIDER NET ────────────────────────
//
// [stated] Brad, on the Lionel Service Manual viewer: "be able to click outside
// of the box to close. sometimes its long and you have to go all the way down
// to close it" → "yes" — for read-only viewers, and that viewer only so far.
// It lives in ONE named helper (maintenance.js _smOutsideCloses) so it can be
// counted. The Parts diagrams pop-up beside Need-a-part does not get it.
//
// The scan above reads ONE line and ONE spelling (`e.target`). Building this
// exception found a form it had missed since v0.9.1541: the "Asking prices"
// fill-in screen wrote `ev.target === ov` and lost every typed price on a
// stray click. So this net takes every name an event goes by (e / ev / evt /
// event) and looks four lines on for the removal.
function backdropClosers(dir, files) {
  const hits = [];
  files.forEach(function (f) {
    const lines = fs.readFileSync(path.join(dir, f), 'utf8').split('\n');
    lines.forEach(function (ln, i) {
      if (/^\s*(\/\/|\*|<!--)/.test(ln)) return;
      const m = ln.match(/\b(?:e|ev|evt|event)\.target\s*===\s*([A-Za-z_$][\w$]*)/);
      if (!m) return;
      const win = lines.slice(i, i + 4).join('\n');
      if (new RegExp('\\b' + m[1].replace(/\$/g, '\\$') + '\\.remove\\(\\)').test(win)) hits.push(f + ':' + (i + 1));
    });
  });
  return hits;
}
{
  const MAINT = fs.readFileSync(path.join(APPDIR, 'maintenance.js'), 'utf8');
  const hd = MAINT.indexOf('  function _smOutsideCloses(ov) {');
  const helperLine = hd < 0 ? -1 : MAINT.slice(0, hd).split('\n').length;
  const closers = backdropClosers(APPDIR, SCANNED);
  const inHelper = c => { const p = c.split(':'); return p[0] === 'maintenance.js' && +p[1] > helperLine && +p[1] < helperLine + 12; };
  ok('the wider net finds exactly ONE backdrop close — inside the viewer\'s helper',
     hd > 0 && closers.length === 1 && inHelper(closers[0]), closers.join(', '));
  const calls = [];
  SCANNED.forEach(function (f) {
    fs.readFileSync(path.join(APPDIR, f), 'utf8').split('\n').forEach(function (ln, i) {
      if (/_smOutsideCloses\(/.test(ln) && !/function _smOutsideCloses/.test(ln)) calls.push(f + ':' + (i + 1) + ' ' + ln.trim());
    });
  });
  ok('…and ONE overlay uses it: the service-manual viewer, nothing else',
     calls.length === 1 && /_smOutsideCloses\(document\.getElementById\('maint-sm-viewer'\)\)/.test(calls[0]), calls.join(' | '));
  const viewer = MAINT.slice(MAINT.indexOf('window._smOpenViewer = function'), hd);
  ok('…which has nothing to type in (read-only)', viewer.length > 200 && !/<input|<select|<textarea/.test(viewer));
  ok('…and is still guarded, so device Back closes it too', /rrDismissGuard\(document\.getElementById\('maint-sm-viewer'\)\)/.test(viewer));
  const dg = MAINT.slice(MAINT.indexOf("var DG_ID = 'maint-diagrams-pop';"), MAINT.indexOf('window._maintPopSearch = function'));
  ok('…the Parts diagrams pop-up does NOT close on an outside click', dg.length > 500 && !/_smOutsideCloses/.test(dg));
  // planted: the price form's spelling, and a removal on the next line
  const os = require('os');
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dg-plant-'));
  fs.writeFileSync(path.join(tmpDir, 'a.js'), "  ov.addEventListener('click', function (ev) { if (ev.target === ov) ov.remove(); });\n");
  fs.writeFileSync(path.join(tmpDir, 'b.js'), "x.addEventListener('click', function (evt) {\n  if (evt.target === box)\n    box.remove();\n});\n");
  const pa = backdropClosers(tmpDir, ['a.js']), pb = backdropClosers(tmpDir, ['b.js']);
  fs.rmSync(tmpDir, { recursive: true, force: true });
  ok('PLANTED: the "Asking prices" spelling (ev.target) — the one-line scan misses it, the wide net catches it',
     pa.length === 1 && !DISMISSALS.some(d => d.re.test("  ov.addEventListener('click', function (ev) { if (ev.target === ov) ov.remove(); });")));
  ok('PLANTED: a removal split onto a later line is caught', pb.length === 1);
}

// ── v0.9.1791: THE SHARED HELPER, which is where fourteen of them HID ────
//
// After v0.9.1790 said nothing closed on a backdrop click, FOURTEEN overlays
// still did. They went through `bindOverlayClose(ov, closeFn)` in config.js,
// and the call sites do not mention the click target at all — so no amount of
// searching for `e.target === ov` could ever have found them. Three wrong
// answers to Brad came out of enumerating SPELLINGS instead of asking what the
// pattern MEANS.
//
// The lesson, pinned here because a shared helper is exactly where a behaviour
// hides from a text search: **a scan over call sites cannot see a behaviour
// that lives in the callee.** So this checks the callee directly.
const CFG = fs.readFileSync(path.join(APPDIR, 'config.js'), 'utf8');
const BOC = CFG.slice(CFG.indexOf('window.bindOverlayClose = function'),
                      CFG.indexOf('window.bindOverlayClose = function') + 900);
ok('bindOverlayClose still exists, so its 14 call sites did not have to churn',
   // 2026-11-05 (audit findings 5/11/12): a third argument, opts — { noBack: true } for a box built once and only hidden/shown
   /window\.bindOverlayClose = function \(ov, closeFn, opts\)/.test(BOC));
ok('…and it DELEGATES to the one guard instead of closing anything',
   /rrDismissGuard\(ov, closeFn, opts\)/.test(BOC));
ok('…it closes nothing itself — no remove, no closeFn on a click',
   !/\.remove\(\)/.test(BOC) && !/closeFn\(e\)/.test(BOC));
ok('…and the drag-safety it needed only BECAUSE it closed is gone with it',
   !/mousedown/.test(BOC) && !/touchstart/.test(BOC));
ok('closeFn is not dead — it rides to BackStack so Back runs the overlay\'s own close',
   /BackStack\.wire\(ov, closeFn\)/.test(APP));
{
  const BS = fs.readFileSync(path.join(APPDIR, 'back-stack.js'), 'utf8');
  ok('…and BackStack.wire actually honours it, rather than removing the element anyway',
     /function wire\(elOrId, closeFn\)/.test(BS) &&
     /if \(typeof closeFn === 'function'\) \{ try \{ closeFn\(\); \} catch \(e\) \{\} return; \}/.test(BS));
}

// ════════════════════════════════════════════════════════════════════════
section('E. Planted offenders — every rule above can actually fail');
{
  // 1 — the shipped bug: the backdrop closes the dialog.
  const naive = GUARD.replace(
    /ov\.addEventListener\('click'[\s\S]*?\}\);/,
    "ov.addEventListener('click', function (e) { if (e.target === ov) ov.remove(); });");
  const b = build(naive);
  const ov = mkEl('div');
  b.guard(ov);
  ov.fire('click', ev(ov));
  ok('a guard that closes on a backdrop click is caught — THE BUG BRAD REPORTED',
     naive !== GUARD && ov._removed === true);

  // 2 — v1785 creeping back: close when it thinks nothing changed.
  const v1785ish = GUARD.replace(
    "if (e.target === ov) { e.stopPropagation(); e.preventDefault(); }",
    "if (e.target === ov && !ov._touched) ov.remove();");
  const c = build(v1785ish);
  const ov2 = mkEl('div');
  c.guard(ov2);
  ov2.fire('click', ev(ov2));
  ok('the v1785 "close if unchanged" rule creeping back is caught',
     v1785ish !== GUARD && ov2._removed === true);

  // 3 — the BackStack wiring is dropped, so device Back stops working.
  const noBack = GUARD.replace(/try \{ if \(window\.BackStack[\s\S]*?\} catch \(e\) \{\}/, '');
  const d = build(noBack);
  d.guard(mkEl('div'));
  ok('losing the BackStack wiring is caught', noBack !== GUARD && d.wired.length === 0);

  // 4 — the double-guard latch goes and two handlers stack.
  const noLatch = GUARD.replace(/if \(!ov \|\| ov\._rrGuarded\) return;\s*\n\s*ov\._rrGuarded = true;/,
                                'if (!ov) return;');
  const e4 = build(noLatch);
  const ov4 = mkEl('div');
  e4.guard(ov4); e4.guard(ov4);
  ok('losing the double-guard latch is caught',
     noLatch !== GUARD && (ov4._l.click || []).length === 2);

  // 5 — the way-out scan must FIRE on a trapped dialog, and must NOT be fooled
  //     by an escaped ✕. Both halves, or it is worthless — and the second half
  //     is the one that actually bit.
  const trappedSrc = "function _t() {\n  var ov = 1;\n  rrDismissGuard(ov);\n  ov.innerHTML = '<div>no exit here</div>';\n}";
  const escapedX  = "function _t() {\n  var ov = 1;\n  rrDismissGuard(ov);\n  ov.innerHTML = '<button>\\u2715</button>';\n}";
  function hasWayOut(src) { return WAYS.test(decode(src)); }
  ok('the scan FIRES on a dialog with no way out', !hasWayOut(trappedSrc));
  ok('…and is NOT fooled by an ✕ written as \\u2715', hasWayOut(escapedX));
  ok('…and reading it RAW would have been fooled — which is why it decodes',
     !WAYS.test(escapedX));

  // 6 — v0.9.1789: the spelling this scan was BLIND to for three releases.
  //     Both halves matter. It must fire on the inline attribute form, and the
  //     OLD one-spelling pattern must be shown to miss it — otherwise there is
  //     nothing to prove the widening was needed, and someone narrows it back.
  const inlineOffender = 'onclick="if(event.target===this)_wbCloseCard()"';
  const oldPattern = /e\.target === ([A-Za-z_$][\w$]*)\b[\s\S]{0,40}\.remove\(\)/;
  ok('the inline onclick="if(event.target===this)…" spelling is caught now',
     DISMISSALS.some(d => d.re.test(inlineOffender)));
  ok('…and the v1786 pattern alone would have walked straight past it — the actual miss',
     !oldPattern.test(inlineOffender));

  // 7 — and the same offender hidden in index.html, which was not read at all.
  const ixOffender = fs.readFileSync(path.join(APPDIR, 'index.html'), 'utf8')
    .replace('<body', '<div id="x" onclick="if(event.target===this)_closeX()"></div><body');
  ok('an offender planted in index.html is caught — the file the old scan never opened',
     ixOffender.split('\n').some(ln => DISMISSALS.some(d => d.re.test(ln))));

  // 8 — v0.9.1790: a way out whose LABEL lives in a copy constant. Both
  //     halves again: the resolver must find it, and the raw read must be
  //     shown to miss it, or the resolver looks like decoration and gets cut.
  const fileSrc = "var PARTS_COPY = {\n  cancel: 'Cancel'\n};";
  const viaConst = "ov.innerHTML = '<button>' + PARTS_COPY.cancel + '</button>';";
  ok('a Cancel held in a copy constant counts as a way out',
     WAYS.test(resolveCopy(viaConst, fileSrc)));
  ok('…and reading it RAW would have called that dialog a trap — the actual false alarm',
     !WAYS.test(viaConst));
  const twice = "var A = { cancel: 'Cancel' };\nvar B = { cancel: 'Abandon' };";
  ok('a key defined twice is NOT resolved — a wrong substitution could hide a real trap',
     !WAYS.test(resolveCopy(viaConst, twice)));

  // 9 — v0.9.1791: THE SHARED HELPER GOING BACK TO CLOSING. This is the one
  //     that actually happened, fourteen times over, and no call-site scan
  //     would notice: the call sites would be unchanged and still read
  //     `bindOverlayClose(ov, fn)`.
  const bocClosing = BOC.replace(/rrDismissGuard\(ov, closeFn\)/, 'closeFn(e)');
  ok('bindOverlayClose reverting to closing is caught — the fourteen that hid',
     !/rrDismissGuard\(ov, closeFn\)/.test(bocClosing));
  ok('…and a CALL-SITE scan would not have noticed, which is the whole point',
     /bindOverlayClose\(/.test('bindOverlayClose(ov, function () { ov.remove(); });') &&
     !DISMISSALS.some(d => d.re.test('bindOverlayClose(ov, function () { ov.remove(); });')));

  // 10 — BackStack.wire quietly ignoring the closeFn: the overlay would still
  //      vanish on Back, so it LOOKS fine, while the cleanup never runs.
  const BS2 = fs.readFileSync(path.join(APPDIR, 'back-stack.js'), 'utf8')
    .replace(/if \(typeof closeFn === 'function'\)[\s\S]*?return; \}/, '');
  ok('BackStack.wire dropping the closeFn is caught — the overlay still goes, the cleanup does not',
     !/typeof closeFn === 'function'/.test(BS2));
}

console.log('\n' + (fail ? 'FAILED' : 'ALL PASS') + '  —  ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
