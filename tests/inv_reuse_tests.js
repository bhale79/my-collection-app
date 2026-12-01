#!/usr/bin/env node
// ═══════════════════════════════════════════════════════════════════════════
// INVENTORY NUMBERS ARE NEVER HANDED OUT AGAIN — invreuse (audit finding 20,
// 2026-11-27; the five-platform audit, run_20261127T1539 → PLAN_2026-11-03_APP_AUDIT.md
// "RE-RUN 2026-11-27"). Real Chromium, the REAL app, a fake sheet.
//
// WHAT WENT WRONG: nextInventoryId() = the highest number in the loaded lists
// + 1, guarded by "the highest number ever handed out" — kept in localStorage,
// PER BROWSER. Device A adds copy 478 and removes it; device B's mark is lower
// and the live max is 477, so B hands out 478 AGAIN. Deleted Rows still holds
// the old 478; Returned (rrSaleReturned) finds a copy's rows there by
// "[sale <number> <date>]" and can pull the OTHER copy's rows back.
//
// THE FIX, proved here on planted offenders:
//   R1  config: Deleted Rows is read with the other echo tabs (column E = the
//       removed row's number), so the sheet's highest number counts every
//       number the account has ever used.
//   R2  the before-save check renumbers a new row whose number is already USED
//       anywhere on the sheet (live, sold, listed, wanted, or removed) — silently;
//       nobody saw it — and raises this device's own mark, so the NEXT number
//       starts above everything.
//   R3  planted: without Deleted Rows in the read, the recycled number lands.
//   R4  a paired save (engine minted FIRST, tender minted later and appended
//       FIRST) keeps the engine's lower number — the rule is "used", never
//       "at or below the highest" (the independent review of 2026-11-28 caught
//       that an at-or-below rule renumbered every engine).
//   R5  Returned's by-number fallback matches a Deleted-Rows line by the item
//       number too (through baseItemNum, so Sold "2343" meets archived "2343-P");
//       the TAG matches are left alone — a grouped sale files the tender / box
//       under the same tag with their own numbers (source pins + planted offender).
// ═══════════════════════════════════════════════════════════════════════════
const fs = require('fs'), path = require('path');
let chromium;
try { chromium = require('playwright').chromium; }
catch (e) { console.log('FAILED  —  inv_reuse_tests needs playwright and it is not installed.'); process.exit(1); }
const APP = path.join(__dirname, '..', 'app');
const read = f => fs.readFileSync(path.join(APP, f), 'utf8');
let pass = 0, fail = 0;
function T(n, cond, detail) { console.log((cond ? 'PASS' : 'FAIL') + '  ' + n + (cond ? '' : '  -> ' + String(JSON.stringify(detail)).slice(0, 900))); cond ? pass++ : fail++; }

// ── source pins (and that each pin can fail) ────────────────────────────────
const cfg = read('config.js'), col = read('collections.js'), pages = read('app-pages.js');
const PIN_ECHO = /echoTabs:\s*\[[\s\S]*?\{\s*tab:\s*'Deleted Rows',\s*col:\s*4\s*\}[\s\S]*?\]/;
const PIN_USED = /out\.used\[String\(n\)\] = true;/;
const PIN_RECYCLED = /var recycled = !!\(read\.used && read\.used\[id\]\);\s*\n\s*if \(read\.at\[id\] \|\| used\[id\] \|\| recycled\)/;
const PIN_BUMP = /_bumpHwm\(read\.max, sid\);/;
const PIN_LCLF = /l\.tab === PERSONAL_TAB && l\.invId === invId && sameNum\(l\)[\s\S]*?l\.tab === FS_TAB && l\.invId === invId && sameNum\(l\)/;
const PIN_TAGS_PLAIN = /var mine = lines\.filter\(function \(l\) \{ return l\.why\.indexOf\(exact\) >= 0; \}\);[\s\S]*?l\.why\.indexOf\('\[sale ' \+ id \+ ' '\) >= 0; \}\);/;
const PIN_BASE = /var _numKey = function \(s\) \{[^\n]*baseItemNum[^\n]*toUpperCase\(\); \};\s*\n\s*var sameNum = function \(l\) \{ var a = _numKey\(l\.itemNum\), b = _numKey\(num\); return !a \|\| !b \|\| a === b; \};/;
T('R1 config.js: Deleted Rows (column E) is one of the echo tabs the number check reads', PIN_ECHO.test(cfg));
T('R1p …and the pin fails when the line is taken out', !PIN_ECHO.test(cfg.replace(/\n\s*\{ tab: 'Deleted Rows',\s*col: 4 \},?/, '\n')));
T('R2a collections.js: the sheet read keeps every number it saw (the used set)', PIN_USED.test(col));
T('R2b collections.js: a new number already USED anywhere on the sheet is renumbered — never "at or below the highest"', PIN_RECYCLED.test(col) && !/Number\(id\) <= read\.max/.test(col));
T('R2c collections.js: the device\'s own mark is raised to the sheet\'s highest', PIN_BUMP.test(col));
T('R5a app-pages.js: Returned\'s by-number fallback (lc / lf) checks the item number too', PIN_LCLF.test(pages));
T('R5p …and the pin fails when that check is dropped', !PIN_LCLF.test(pages.replace("l.tab === FS_TAB && l.invId === invId && sameNum(l)", "l.tab === FS_TAB && l.invId === invId")));
T('R5b …while the TAG matches stay plain (a grouped sale\'s tender / box carry their own numbers under the same tag)', PIN_TAGS_PLAIN.test(pages));
T('R5c the item-number check goes through baseItemNum (Sold "2343" meets archived "2343-P") and lets a blank through', PIN_BASE.test(pages));

// ── the real app on a fake sheet ────────────────────────────────────────────
async function boot(browser, trash) {
  const pg = await browser.newPage({ viewport: { width: 1300, height: 900 } });
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**', r => { const u = r.request().url(); if (!u.startsWith('file://')) return r.abort(); return r.continue(); });
  await pg.goto('file://' + path.join(APP, 'index.html'), { waitUntil: 'domcontentloaded' });
  await pg.waitForTimeout(800);
  await pg.evaluate((trash) => {
    window.accessToken = 'tok'; accessToken = 'tok';
    window.showToast = function (m) { (window.__toasts = window.__toasts || []).push(String(m)); };
    const F = PERSONAL_FIELD_INDEX, N = PERSONAL_SCHEMA.length;
    const item = (num, inv) => { const r = new Array(N).fill(''); r[F.itemNum] = num; r[F.manufacturer] = 'Lionel'; r[F.inventoryId] = String(inv); r[F.condition] = '7'; return r; };
    // The account: two live items (44, 45). Item 46 was added on ANOTHER device and
    // removed — its row sits in Deleted Rows (when · from tab · was row · why · inv id · item number · cells…).
    window.__S = { HOME: {
      'My Collection': [item('2343', 44), item('6464-1', 45)], 'Sold': [], 'For Sale': [], 'Want-Upgrade List': [], 'Contacts': [],
      'Deleted Rows': trash ? [['2026-11-27 10:00', 'My Collection', '7', 'removed by Brad', '46', '2055']] : [],
    } };
    window.__calls = [];
    const colIdx = L => { let n = 0; for (const ch of String(L)) n = n * 26 + (ch.charCodeAt(0) - 64); return n - 1; };
    const tabOf = r => r.split('!')[0].replace(/^'|'$/g, '').replace(/''/g, "'");
    const cols = r => { const m = /!([A-Z]+)(\d+)?(?::([A-Z]+)(\d+)?)?$/.exec(r); return m ? { c0: colIdx(m[1]), r0: Number(m[2] || 3), c1: m[3] ? colIdx(m[3]) : colIdx(m[1]), r1: m[4] ? Number(m[4]) : null } : { c0: 0, r0: 3, c1: 200, r1: null }; };
    const slice = (sid, r) => {
      const t = (window.__S[sid] || {})[tabOf(r)]; if (!t) return null;
      const g = cols(r); const out = [];
      for (let i = g.r0 - 3; i < t.length && (g.r1 == null || i <= g.r1 - 3); i++) out.push((t[i] || []).slice(g.c0, g.c1 + 1));
      return out;
    };
    const ok = b => ({ ok: true, status: 200, json: async () => b, text: async () => JSON.stringify(b) });
    window.fetch = async function (url, opts) {
      const u = decodeURIComponent(String(url)); const method = (opts && opts.method) || 'GET';
      if (u.includes('googleapis.com/drive/')) return ok({ files: [], id: 'x' });
      const sm = /spreadsheets\/([^/?:]+)/.exec(u); const sid = sm ? sm[1] : '';
      if (/\?fields=sheets\.properties/.test(u)) { window.__calls.push({ sid, kind: 'tabs' }); return ok({ sheets: Object.keys(window.__S[sid] || {}).map(t => ({ properties: { title: t } })) }); }
      if (/values:batchGet/.test(u)) {
        const ranges = [...u.matchAll(/ranges=([^&]+)/g)].map(m => m[1]);
        window.__calls.push({ sid, kind: 'batchGet', ranges });
        return ok({ valueRanges: ranges.map(r => ({ range: r, values: slice(sid, r) || [] })) });
      }
      const am = /\/values\/([^?]+):append/.exec(u);
      if (am && method === 'POST') {
        const t = tabOf(am[1]); const body = JSON.parse(opts.body);
        const tab = (window.__S[sid][t] = window.__S[sid][t] || []); const first = tab.length + 3;
        body.values.forEach(v => tab.push(v.slice()));
        window.__calls.push({ sid, kind: 'append', tab: t, row: first, values: body.values });
        return ok({ updates: { updatedRange: t + '!A' + first + ':ZZ' + (first + body.values.length - 1) } });
      }
      const vm = /\/values\/([^?]+)\?/.exec(u);
      if (vm && method === 'PUT') {
        const r = vm[1]; const body = JSON.parse(opts.body); const g = cols(r); const t = tabOf(r);
        const tab = (window.__S[sid][t] = window.__S[sid][t] || []);
        (body.values || []).forEach((row, k) => { const ri = g.r0 - 3 + k; tab[ri] = tab[ri] || []; row.forEach((v, j) => { tab[ri][g.c0 + j] = v; }); });
        window.__calls.push({ sid, kind: 'put', range: r, values: body.values });
        return ok({ updatedCells: 1 });
      }
      if (vm && method === 'GET') { const r = vm[1]; window.__calls.push({ sid, kind: 'get', range: r }); const v = slice(sid, r); return ok(v ? { range: r, values: v } : { error: { message: 'Unable to parse range: ' + r } }); }
      return ok({});
    };
    driveCache.vaultId = 'VAULT'; driveCache.photosId = 'HOME-ROOT'; driveCache.soldPhotosId = 'HOME-SOLD'; driveCache._validated = true;
    rrSetHomeSheet('HOME', 'test');
    localStorage.setItem('lv_personal_id', 'HOME');
    window._offlineMode = false;
  }, trash !== false);
  return { pg, errs };
}

// One device, whose own mark has never seen 46, adds an item. plant: 'none' | 'noecho' | 'norule'
async function run(browser, plant) {
  const { pg, errs } = await boot(browser);
  const out = await pg.evaluate(async (plant) => {
    const out = {}; const F = PERSONAL_FIELD_INDEX;
    await loadPersonalData(); await new Promise(r => setTimeout(r, 300));
    const mk = (num, inv) => { const r = new Array(PERSONAL_SCHEMA.length).fill(''); r[F.itemNum] = num; r[F.inventoryId] = inv; r[F.manufacturer] = 'Lionel'; return r; };
    const myCol = () => window.__S.HOME['My Collection'].map(r => r[F.itemNum] + '#' + r[F.inventoryId]);
    if (plant === 'noecho') RR_COLLECTIONS.echoTabs = RR_COLLECTIONS.echoTabs.filter(d => d.tab !== 'Deleted Rows');   // the old read: Deleted Rows not counted
    localStorage.setItem('lv_inv_hwm', '45');      // this device's own mark: it never handed out 46
    const id = nextInventoryId();                   // → '46', the removed item's number, born again
    window.__toasts = [];
    await sheetsAppend('HOME', PERSONAL_TAB + '!A:A', [mk('1666', id)]);
    out.id = id; out.rows = myCol(); out.now = rrInvIdNow(id, 'HOME'); out.toasts = window.__toasts.slice();
    out.hwm = localStorage.getItem('lv_inv_hwm');
    out.next = nextInventoryId();                   // what this device hands out next
    out.reads = window.__calls.filter(c => c.kind === 'batchGet').map(c => c.ranges.map(r => r.split('!')[0].replace(/'/g, '')).join(','));
    return out;
  }, plant);
  await pg.close();
  return { out, errs };
}

// A paired save on ONE device: the engine's number is minted first, the tender's later (higher),
// and the TENDER row is appended first (wizard-save.js: tender at ~2566, engine at ~2650).
async function paired(browser) {
  const { pg, errs } = await boot(browser, false);   // nothing in Deleted Rows
  const out = await pg.evaluate(async () => {
    const out = {}; const F = PERSONAL_FIELD_INDEX;
    await loadPersonalData(); await new Promise(r => setTimeout(r, 300));
    const mk = (num, inv) => { const r = new Array(PERSONAL_SCHEMA.length).fill(''); r[F.itemNum] = num; r[F.inventoryId] = inv; r[F.manufacturer] = 'Lionel'; return r; };
    const myCol = () => window.__S.HOME['My Collection'].map(r => r[F.itemNum] + '#' + r[F.inventoryId]);
    localStorage.setItem('lv_inv_hwm', '45');
    const engine = nextInventoryId(), tender = nextInventoryId();   // 46, 47
    window.__toasts = [];
    await sheetsAppend('HOME', PERSONAL_TAB + '!A:A', [mk('2343T', tender)]);   // the tender lands first
    await sheetsAppend('HOME', PERSONAL_TAB + '!A:A', [mk('2343', engine)]);    // then the engine, with the LOWER number
    out.engine = engine; out.tender = tender; out.rows = myCol(); out.toasts = window.__toasts.slice();
    out.engineNow = rrInvIdNow(engine, 'HOME'); out.tenderNow = rrInvIdNow(tender, 'HOME');
    return out;
  });
  await pg.close();
  return { out, errs };
}

(async () => {
  const ex = '/opt/pw-browsers/chromium';   // the house rule (browser_launch_path_tests): a browser path with a fallback
  const browser = await chromium.launch(fs.existsSync(ex) ? { executablePath: ex } : {});
  try {
    console.log('\n== R2 · the removed item\'s number is NOT born again on the second device ==');
    const a = await run(browser, 'none');
    T('R2-0 no script error', a.errs.length === 0, a.errs);
    T('R2-1 this device minted the removed item\'s number (46) — the stale view the fix is for', a.out.id === '46', a.out);
    T('R2-2 …but the row lands with the next number above everything the account ever used (47), not 46', a.out.rows.includes('1666#47') && !a.out.rows.includes('1666#46'), a.out.rows);
    T('R2-3 the caller is told the number it now has', a.out.now === '47', a.out.now);
    T('R2-4 silently — nobody had seen 46, so no "also used by another device" message', a.out.toasts.length === 0, a.out.toasts);
    T('R2-5 this device\'s own mark caught up (47), and the next number it hands out is 48', a.out.hwm === '47' && a.out.next === '48', { hwm: a.out.hwm, next: a.out.next });
    T('R2-6 the number check read Deleted Rows with the other tabs', a.out.reads.some(r => /Deleted Rows/.test(r)), a.out.reads);

    console.log('\n== R3 · planted: Deleted Rows not read → the recycled number lands (the old behaviour) ==');
    const b = await run(browser, 'noecho');
    T('R3-0 no script error', b.errs.length === 0, b.errs);
    T('R3-1 the planted offender is caught: without Deleted Rows in the read, 46 is born again', b.out.rows.includes('1666#46') && !b.out.reads.some(r => /Deleted Rows/.test(r)), b.out);

    console.log('\n== R4 · a paired save keeps the engine\'s lower number (tender appended first) ==');
    const c = await paired(browser);
    T('R4-0 no script error', c.errs.length === 0, c.errs);
    T('R4-1 engine 46 and tender 47 were minted in that order', c.out.engine === '46' && c.out.tender === '47', c.out);
    T('R4-2 the tender landed first as 47, and the engine STILL landed as 46 — not moved to 48', c.out.rows.includes('2343T#47') && c.out.rows.includes('2343#46') && !c.out.rows.includes('2343#48'), c.out.rows);
    T('R4-3 neither number was remapped and nothing was said', c.out.engineNow === '46' && c.out.tenderNow === '47' && c.out.toasts.length === 0, c.out);
  } finally { await browser.close(); }
  console.log(`\n${fail ? 'FAILED' : 'PASSED'}  —  ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAILED  —  ' + (e && e.stack || e)); process.exit(1); });
