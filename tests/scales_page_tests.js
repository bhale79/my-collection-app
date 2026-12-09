// SCALES AND MAKERS PAGE — therailroster.com/scales/   (siteupdate, 2026-12-08)
//
// [stated] Brad 2026-11-29: counts per scale and per maker, ROUNDED DOWN to the
// nearest 500 ("if we have 1900, we say 1500"); 2026-12-08 "I would like to see
// what it looks like" — the page is built from one counts file by
// tools/site/build-scales-page.js, and its whole-catalog figure is
// BRAND_CATALOG_COUNT in app/config.js (the one figure the app and the home page use).
//
// Checks, each against the real repo AND a planted offender that must fail:
//   B  the page on disk is exactly what the script makes from the counts (no hand edits)
//   T  the page's whole-catalog figure is config's BRAND_CATALOG_COUNT, and no other
//      six-digit "N+" figure stands in for it
//   R  every number on a scale card is a multiple of 500, and no maker under 500 gets one
//   O  the cards run biggest trains to smallest (G, Standard, O, S, HO, N, Z)
//   L  the page is published (site-files list) and the home page links to it
//   W  no "AI" in the words (the audience is older collectors — product rule)
//   C  no claim we cannot back up: no growth schedule ("every week", daily, monthly —
//      the same rule photo-inbox §284 holds the home page to) and no "every scale" /
//      "every maker" / "whatever runs" promise — [stated] Brad 2026-12-08: "don't think
//      we can say every scale and every maker"; the page is a LIST of what we have.
'use strict';
const fs = require('fs');
const path = require('path');
const { plantsOn, plantsSkipped } = require('./lib/plants');
const ROOT = path.join(__dirname, '..');
const gen = require(path.join(ROOT, 'tools', 'site', 'build-scales-page.js'));

let pass = 0, fail = 0;
function ok(name, cond, why) {
  if (cond) { pass++; console.log('  ok    ' + name); }
  else { fail++; console.log('  FAIL  ' + name + (why ? '  —  ' + why : '')); }
}
const rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

function snapshot() {
  return {
    page: rd('scales/index.html'),
    counts: JSON.parse(rd('tools/site/scale-counts.json')),
    cfg: rd('app/config.js'),
    home: rd('index.html'),
    files: rd('.github/site-files.txt'),
  };
}

function checkBuilt(s) {
  let want;
  try { want = gen.build(s.counts, gen.readCount(s.cfg)); } catch (e) { return e.message; }
  return want === s.page ? '' : 'scales/index.html differs from what the script makes — re-run node tools/site/build-scales-page.js';
}
function checkTotal(s) {
  const m = s.cfg.match(/const BRAND_CATALOG_COUNT = '([\d,]+\+)';/);
  if (!m) return 'config has no BRAND_CATALOG_COUNT';
  const tot = (s.page.match(/<div class="total">([^<]*)<\/div>/) || [])[1];
  if (tot !== m[1]) return 'the page total is ' + tot + ', config says ' + m[1];
  const sixes = (s.page.match(/\d{3},\d{3}\+/g) || []).filter(f => f !== m[1]);
  if (sixes.length) return 'another whole-catalog-sized figure on the page: ' + sixes.join(', ');
  return '';
}
function checkRounding(s) {
  const nums = [...s.page.matchAll(/<(?:b|div class="big")>([\d,]+)\+<\/(?:b|div)>/g)].map(x => +x[1].replace(/,/g, ''));
  if (!nums.length) return 'no counts found on the page';
  const bad = nums.filter(n => n % 500 !== 0 || n < 500);
  return bad.length ? 'not rounded down to 500: ' + bad.join(', ') : '';
}
function checkOrder(s) {
  const ids = [...s.page.matchAll(/<article class="card" id="([a-z]+)">/g)].map(x => x[1]);
  const want = gen.SCALES.map(x => x[0]).filter(id => ids.includes(id));
  if (ids.length < 5) return 'only ' + ids.length + ' scale cards';
  return ids.join(',') === want.join(',') ? '' : 'cards out of order: ' + ids.join(',');
}
function checkLinked(s) {
  if (!/^publish: scales$/m.test(s.files)) return 'scales is not on the site-files publish list';
  if (!/href="\/scales\/"/.test(s.home)) return 'the home page does not link to /scales/';
  return '';
}
function checkWords(s) {
  const text = s.page.replace(/<[^>]+>/g, ' ');
  return /\bAI\b/.test(text) ? 'the page says "AI"' : '';
}

function checkClaims(s) {
  const text = s.page.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  const meta = (s.page.match(/<meta name="description" content="([^"]*)"/) || [])[1] || '';
  const all = text + ' ' + meta;
  const bad = [/every (week|day|month)/i, /\b(daily|weekly|monthly)\b/i, /every (scale|maker|brand|train)/i, /whatever runs/i]
    .map(r => (all.match(r) || [])[0]).filter(Boolean);
  const home = s.home.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
  const h = home.match(/every scale|every maker|scale & maker\b/i);
  if (h) bad.push('home page: ' + h[0]);
  return bad.length ? 'a claim we cannot back up: ' + bad.join(', ') : '';
}

const CHECKS = [['B built from the counts', checkBuilt], ['T total is config\'s figure', checkTotal],
  ['R rounded down to 500', checkRounding], ['O biggest to smallest', checkOrder],
  ['L published and linked', checkLinked], ['W no "AI" wording', checkWords],
  ['C no claim we cannot back up', checkClaims]];

console.log('scales_page_tests — the real repo');
const real = snapshot();
for (const [n, f] of CHECKS) { const e = f(real); ok(n, !e, e); }

const PLANTS = [
  ['B', checkBuilt, s => { s.page = s.page.replace('items in the catalog', 'items we carry'); }, 'a hand edit to the page'],
  ['T', checkTotal, s => { s.cfg = s.cfg.replace(/const BRAND_CATALOG_COUNT = '[\d,]+\+';/, "const BRAND_CATALOG_COUNT = '999,000+';"); }, 'config figure moved, page not rebuilt'],
  ['T', checkTotal, s => { s.page = s.page.replace('<p>items from', '<p>over 250,000+ items from'); }, 'a second big figure typed in'],
  ['R', checkRounding, s => { s.page = s.page.replace(/<b>[\d,]+\+<\/b>/, '<b>1,900+</b>'); }, 'a count not rounded down'],
  ['O', checkOrder, s => { s.page = s.page.replace('id="g"', 'id="TMP"').replace('id="z"', 'id="g"').replace('id="TMP"', 'id="z"'); }, 'G and Z swapped'],
  ['L', checkLinked, s => { s.files = s.files.replace(/^publish: scales$/m, ''); }, 'not published'],
  ['L', checkLinked, s => { s.home = s.home.split('href="/scales/"').join('href="/"'); }, 'home page link removed'],
  ['W', checkWords, s => { s.page = s.page.replace('find your scale', 'our AI finds your scale'); }, '"AI" in the words'],
  ['C', checkClaims, s => { s.page = s.page.replace('The catalog keeps growing', 'New ones are added every week'); }, 'a weekly growth promise'],
  ['C', checkClaims, s => { s.page = s.page.replace('<h1>The scales and makers in the catalog</h1>', '<h1>Every scale and every maker</h1>'); }, 'an "every scale" heading'],
  ['C', checkClaims, s => { s.page = s.page.replace('content="Seven scales', 'content="Every scale'); }, '"every scale" in the Google description'],
  ['C', checkClaims, s => { s.home = s.home.replace('see the list of scales &amp; makers', 'every scale &amp; maker'); }, '"every scale & maker" back on the home page'],
];
if (plantsOn()) {
  console.log('scales_page_tests — planted offenders (each must FAIL its check)');
  for (const [tag, f, plant, what] of PLANTS) {
    const s = snapshot(); plant(s); const e = f(s);
    ok(tag + ' catches: ' + what, !!e, 'the planted offender got through');
  }
} else plantsSkipped(PLANTS.length);

console.log('\n' + (fail ? 'FAILED' : 'PASSED') + '  —  scales_page_tests: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
