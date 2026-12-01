#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// THE LEFT MENU'S WIDTH — 2026-11-29 (menuwidth)
// (real Chromium, the REAL app)   PLAN_2026-11-29_MENU_WIDTH.md
//
// A customer: "ability to resize the left navigation panel ... a bit more screen
// real estate". On a computer the menu's right edge drags; narrower than the words
// snaps to icons only. Measured before: the menu is 260 px and the longest label
// needs ~190 px, so the words alone free ~70 px; icons only ~200. The walks, checks
// and planted offenders live in tests/lib/menu-width-world.js (shared with
// menu_width_plants_tests.js, which runs the second half of the plants).
//   T1  a computer has the edge, on the menu's border (role separator)
//   T2  dragged right: the menu wider by exactly that much, the content area
//       narrower by the same, saved through the ACCOUNT door (stamped)
//   T3  never wider than the widest · T3b nor a third of the window (a smaller
//       window shrinks a saved width to fit)
//   T4  just narrower than the words: it stops where they fit, nothing cut off
//   T5  further: icons only — every row inside, clickable, with a visible icon;
//       Dashboard opens; saved 'slim'
//   T6  icons only: the tip names the page (My Collection keeps its words; Contact)
//   T7  double-click the edge: the usual width, saved ''
//   T8  keys: → +step, ← back to the usual (''), ← stops at the words then icons
//       only, → back to the words, Enter the usual width
//   T9  a reload paints the saved width
//   T10 a tablet (folded menu) · T10b a phone: no edge, no icons-only, the usual width
//   T11 the pinned column titles (listtop) line up after a drag and after icons only
//   T12 cards in a narrow window → the table when the menu goes icons only → cards
//   T13 a click on the edge with no movement saves and tells nothing
//   T13b a 2 px wobble during a click is not a drag
//   T14 a bigger text size widens a words-tight menu; back again
//   T15 a width chosen on another computer is painted when the settings arrive
//   T16 Escape mid-drag: back where it was, nothing saved
//   T17 the edge reports its width (aria-valuenow / valuemax)
//   T18 Extra Large text + a words-tight width + a reload (menu built behind the
//       sign-in screen, with no size): nothing cut off once the app shows, and the
//       page is told (one resize) so it fits the menu's real width
//   T19 a row added later, and a count that grows, in a words-tight menu: it widens
//   T20 icons only: an icon drawn as a symbol (⚠ Report a problem) still shows
//   T21 icons only: a big count sits below its icon, never on it
//   T22 after a drag the keyboard's place is not on the edge (arrows do nothing)
//   T23 the window lost mid-drag ends it · T23b a lost button-up ends it
//   T24 the guided tour pointing into an icons-only menu shows its words, then not
//   T25 a screen reader is told "Icons only" / "Usual width"
//   T26 Home = icons only, End = the widest
//   T27 dragged to within a few px of the usual width: it IS the usual width ('')
//   T28 the switch (owners only for now): a member who is not an owner keeps the menu exactly
//       as before (no edge, no icons only, no saved width, the usual width at Extra Large)
//   T28b an owner in recording mode: the same · T28c 'all' opens it for every member
//   T29 an owner signing in after the menu was built gets the edge
//   T30 as shipped (menuall, 2026-12-01: open to every member): a member who is not an owner gets it ·
//   T30b recording mode: the edge, the usual width · T30c signed out: no edge
//   PLANTED  P1–P16 here (P17–P37 in menu_width_plants_tests.js)
// ═══════════════════════════════════════════════════════════════════════════
const W = require('./lib/menu-width-world.js');
const { plantsOn, plantsSkipped } = require('./lib/plants.js');
if (!W.L.pw) { console.log('FAILED  —  menu_width_tests needs playwright and it is not installed.'); process.exit(1); }
let pass = 0, fail = 0;
function T(n, cond, detail) { console.log((cond ? 'PASS' : 'FAIL') + '  ' + n + (cond ? '' : '  -> ' + JSON.stringify(detail))); cond ? pass++ : fail++; }

(async () => {
  const browser = await W.launch();
  try {
    const A = ['drag', 'third', 'snap', 'icons', 'keys', 'escape', 'stuck', 'pin', 'font', 'later'];
    const B = ['tip', 'dbl', 'tour', 'sync', 'owner', 'reload'];
    const [ra, rb, d, c] = await Promise.all([W.computer(browser, null, A), W.computer(browser, null, B), W.devices(browser), W.cards(browser)]);
    const r = Object.assign({}, ra, rb), C = W.CHECK;
    const words = r.t4 && r.t4.w;
    T('T1  a computer has the drag edge, on the menu\'s border', C.t1(r), r.t1);
    T('T2  dragged right 80 px: the menu +80, the content area −80, saved through the account door', C.t2(r), r.t2);
    T('T3  never wider than the widest', C.t3(r), r.t3);
    T('T3b never wider than a third of the window — a smaller window shrinks it', C.t3b(r), r.t3b);
    T('T4  just narrower than the words: it stops where they fit, nothing cut off', C.t4(r), r.t4);
    T('T5  further: icons only — every row inside, clickable, with its icon; Dashboard opens', C.t5(r), r.t5);
    T('T6  icons only: the tip names the page (My Collection with its words; Contact)', C.t6(r), r.t6);
    T('T7  double-click: the usual width, saved ""', C.t7(r), r.t7);
    T('T8  keys: → +step, ← the usual, ← to the words then icons, → the words, Enter the usual', C.t8(r, words), r.t8);
    T('T9  a reload paints the saved width', C.t9(r), r.t9);
    T('T10 a tablet: no edge, no icons-only, the fold-out menu at the usual width', C.t10(d), d.ipadSide);
    T('T10b a phone: no edge, no icons-only', C.t10b(d), d.phone);
    T('T11 the pinned column titles line up after a drag and after icons only', C.t11(r), r.t11);
    T('T12 cards in a narrow window → the table when the menu goes icons only → cards again', C.t12(c), c);
    T('T13 a click with no movement saves nothing and tells nothing', C.t13(r), r.t13);
    T('T13b a 2 px wobble during a click is not a drag', C.t13b(r), r.t13b);
    T('T14 bigger text widens a words-tight menu, nothing cut; back again', C.t14(r), r.t14);
    T('T15 a width chosen on another computer is painted when the settings arrive', C.t15(r), r.t15);
    T('T16 Escape mid-drag: back where it was, nothing saved', C.t16(r), r.t16);
    T('T17 the edge reports its width', C.t17(r), r.t17);
    T('T18 Extra Large + a words-tight width + a reload: nothing cut off once the app shows', C.t18(r), r.t18);
    T('T19 a row added later / a count that grows: a words-tight menu widens, nothing cut', C.t19(r), r.t19);
    T('T20 icons only: an icon drawn as a symbol still shows', C.t20(r), r.t20);
    T('T21 icons only: a big count sits below its icon, never on it', C.t21(r), r.t21);
    T('T22 after a drag the keyboard\'s place is not on the edge', C.t22(r), r.t22);
    T('T23 the window lost mid-drag: the drag ends, put back, nothing saved', C.t23(r), r.t23);
    T('T23b a lost button-up: the drag ends', C.t23b(r), r.t23b);
    T('T24 the tour pointing into an icons-only menu shows its words, then icons again (nothing saved)', C.t24(r), r.t24);
    T('T25 a screen reader is told "Icons only" / "Usual width"', C.t25(r), r.t25);
    T('T26 Home = icons only, End = the widest', C.t26(r), r.t26);
    T('T27 dragged to within a few px of the usual width: the usual width, saved ""', C.t27(r), r.t27);
    T('T28 owners only: a member who is not an owner keeps today\'s menu (no edge, no icons, no width, even at Extra Large)', C.t28(r), r.t28 && [r.t28.member, r.t28.memberBig]);
    T('T28b an owner in recording mode: today\'s menu', C.t28b(r), r.t28 && r.t28.recording);
    T('T28c the switch set to everyone opens it for a member', C.t28c(r), r.t28 && r.t28.all);
    T('T29 an owner signing in after the menu was built gets the edge', C.t29(r), r.t28 && [r.t28.nobody, r.t28.signedIn]);
    T('T30 as shipped (open to every member, menuall 2026-12-01): a member who is not an owner gets the edge and their width', C.t30(r), r.t28 && r.t28.shipped);
    T('T30b as shipped, recording mode: the edge but the usual width (a help video never shows a saved width)', C.t30b(r), r.t28 && r.t28.shippedRec);
    T('T30c as shipped, signed out behind the sign-in screen: no edge', C.t30c(r), r.t28 && r.t28.shippedOut);
    const errs = [].concat(ra.errs, rb.errs, d.ipadSide.errs, d.phone.errs, c.errs, ra.walkErr || [], rb.walkErr || []);
    T('T0  no page errors', errs.length === 0, errs.slice(0, 3));
    const ids = ['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8', 'P8b', 'P9', 'P10', 'P11', 'P12', 'P13', 'P14', 'P15', 'P16'];
    if (plantsOn()) await W.runPlanted(browser, ids, T); else plantsSkipped(ids.length);
  } finally { await browser.close(); }
  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  if (fail) { console.log('FAILED'); process.exit(1); }
})().catch(e => { console.log('FAILED  —  ' + e.message); process.exit(1); });
