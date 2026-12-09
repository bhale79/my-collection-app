#!/usr/bin/env node
// build-scales-page.js — writes the sales site's "Scales and makers" page
// (scales/index.html) from ONE counts file.
//
//   node tools/site/build-scales-page.js            → writes scales/index.html
//   node tools/site/build-scales-page.js --check    → exit 1 if the page on disk
//                                                     is not what the counts make
//
// Where the numbers come from (siteupdate, Brad 2026-11-29 / 2026-12-08):
//   * tools/site/scale-counts.json — made by Brad's PC counter
//     _Claude_Work_Files\scale_counts\count_scales.js (it reads the live master
//     and the live app's own scale rule). Re-run that, copy its
//     scale_counts_<date>.json over this file, run this script.
//   * The WHOLE-catalog figure is NOT taken from that file: it is
//     BRAND_CATALOG_COUNT in app/config.js — the one place the app and the home
//     page read it — so the three can never disagree.
//   * Every figure is rounded DOWN to the nearest 500 ("if we have 1900, we say
//     1500" — Brad 2026-11-29). A maker under 500 is named without a number.
// The page is plain HTML on purpose: search engines read it as it is, and it
// needs nothing to load before it shows.
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const COUNTS = path.join(__dirname, 'scale-counts.json');
const OUT = path.join(ROOT, 'scales', 'index.html');
const ROUND = 500;

// Biggest trains to smallest (Brad 2026-11-29). Words under each name: plain,
// for collectors who may not know every scale's ratio.
const SCALES = [
  ['g', 'Large Scale', 'G and Gauge 1 · garden trains'],
  ['standard', 'Standard Gauge', 'Prewar tinplate · 2⅛-inch track'],
  ['o', 'O Gauge', '1:48 · three-rail and two-rail'],
  ['s', 'S Gauge', '1:64 · American Flyer and more'],
  ['ho', 'HO Scale', '1:87 · the most popular scale'],
  ['n', 'N Scale', '1:160'],
  ['z', 'Z Scale', '1:220 · the smallest of all'],
];

// How a maker is shown. Anything not listed shows as counted.
const SHOW = {
  'Marklin': 'Märklin',
  'A.C. Gilbert': 'American Flyer (Gilbert)',
  'Ross Custom Switches': 'Ross Switches',
  'Other O makers': 'Other O makers',
  'Other HO makers': 'Other HO makers (many brands)',
};
// Lionel's S line is its American Flyer — say so on the S card only.
const SHOW_BY_SCALE = { s: { 'Lionel': 'Lionel American Flyer' } };

function readCount(cfgSrc) {
  const m = cfgSrc.match(/const BRAND_CATALOG_COUNT = '(\d{1,3}(?:,\d{3})+)\+';/);
  if (!m) throw new Error('app/config.js has no BRAND_CATALOG_COUNT like \'239,000+\'');
  return m[1] + '+';
}
const down = n => Math.floor(n / ROUND) * ROUND;
const fmt = n => n.toLocaleString('en-US');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const nameOf = (sid, m) => (SHOW_BY_SCALE[sid] && SHOW_BY_SCALE[sid][m]) || SHOW[m] || m;

function build(counts, catalogCount) {
  const cards = SCALES.map(([sid, label, sub]) => {
    const per = (counts.byMakerScale && counts.byMakerScale[sid]) || {};
    const total = (counts.byScale && counts.byScale[sid]) || 0;
    if (!total) return '';
    // Biggest first; an "Other … makers" group goes last — it is many small
    // makers together, not one maker, so it never heads the list.
    const other = m => /^Other /.test(m) ? 1 : 0;
    const rows = Object.entries(per).sort((a, b) => other(a[0]) - other(b[0]) || b[1] - a[1] || a[0].localeCompare(b[0]));
    const big = rows.filter(([, v]) => v >= ROUND);
    const small = rows.filter(([, v]) => v < ROUND);
    return [
      '    <article class="card" id="' + sid + '">',
      '      <h2>' + esc(label) + '</h2>',
      '      <div class="sub">' + esc(sub) + '</div>',
      '      <div class="big">' + fmt(down(total)) + '+</div>',
      '      <div class="unit">items in the catalog</div>',
      '      <ul>',
      ...big.map(([m, v]) => '        <li><span>' + esc(nameOf(sid, m)) + '</span><b>' + fmt(down(v)) + '+</b></li>'),
      '      </ul>',
      small.length ? '      <p class="also"><strong>Also:</strong> ' + small.map(([m]) => esc(nameOf(sid, m))).join(' · ') + '</p>' : '',
      '    </article>',
    ].filter(Boolean).join('\n');
  }).filter(Boolean).join('\n');

  const makers = Object.keys(counts.byMaker || {}).filter(m => !/^Other /.test(m)).length;
  const makersWords = makers >= 20 ? 'more than ' + Math.floor(makers / 10) * 10 + ' makers' : makers + ' makers';

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<!-- MADE BY tools/site/build-scales-page.js from tools/site/scale-counts.json (counted ${esc(counts.date || '')})
     and app/config.js BRAND_CATALOG_COUNT. Do not edit by hand — re-run the script. -->
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Scales and Makers — The Rail Roster</title>
<meta name="description" content="Seven scales from G to Z in one collection app: O gauge, HO, N, S, Standard Gauge, Large Scale and Z — ${esc(catalogCount)} items from Lionel, MTH, Atlas, Walthers, Athearn, Märklin, Bachmann and ${esc(makersWords)}.">
<meta name="theme-color" content="#0b111e">
<link rel="canonical" href="https://therailroster.com/scales/">
<link rel="icon" type="image/png" sizes="32x32" href="/app/favicon-32.png">
<link rel="apple-touch-icon" href="/app/icon-192.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Oswald:wght@500;600;700&family=Merriweather+Sans:wght@300;400;700&display=swap" rel="stylesheet">
<style>
  :root {
    --navy: #0b111e; --navy2: #121a2e; --line: #2a3558;
    --orange: #ef5323; --orange-dk: #cf4214; --rust: #7d3a1c;
    --cream: #fdf3dc; --cream2: #f6e9cc; --paper: #fffaf0; --edge: #e5d3a8; --edge2: #efe1bf;
    --ink: #1d1710; --ink2: #4d4232; --ink3: #7d6f58; --gold: #e0b04a;
    --head: 'Oswald', 'Arial Narrow', sans-serif;
    --body: 'Merriweather Sans', 'Segoe UI', Arial, sans-serif;
  }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: var(--body); background: var(--cream); color: var(--ink); line-height: 1.6; font-size: 17px; }
  a { color: var(--orange-dk); }
  .wrap { max-width: 1240px; margin: 0 auto; padding: 0 1.25rem; }
  header { background: var(--navy); border-bottom: 3px solid var(--orange); }
  header .wrap { display: flex; align-items: center; justify-content: space-between; gap: .75rem; min-height: 64px; }
  .brand { display: flex; align-items: center; gap: .7rem; text-decoration: none; color: var(--cream);
    font-family: var(--head); font-weight: 700; font-size: 1.3rem; letter-spacing: .06em; text-transform: uppercase; }
  .brand img { width: 44px; height: 44px; }
  .brand b { color: var(--orange); }
  .btn { display: inline-flex; align-items: center; justify-content: center; min-height: 44px; padding: 0 1.2rem;
    border-radius: 10px; background: var(--orange); color: #fff; font-family: var(--head); font-weight: 600;
    letter-spacing: .06em; text-transform: uppercase; text-decoration: none; }
  .btn:hover { background: var(--orange-dk); }
  .intro { text-align: center; padding: 3rem 0 1.6rem; }
  .label { font-family: var(--head); text-transform: uppercase; letter-spacing: .16em; font-size: .9rem; color: var(--ink3); }
  h1 { font-family: var(--head); font-weight: 700; font-size: clamp(2rem, 5vw, 3.2rem); line-height: 1.08; margin: .4rem 0 .7rem; }
  .intro p { color: var(--ink2); max-width: 760px; margin: 0 auto; font-size: 1.1rem; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(270px, 1fr)); gap: 1.2rem; align-items: start; padding-bottom: 2.5rem; }
  .card { background: var(--paper); border: 1px solid var(--edge); border-radius: 16px; padding: 1.3rem 1.25rem 1rem; }
  .card h2 { font-family: var(--head); text-transform: uppercase; letter-spacing: .08em; font-size: 1.35rem; font-weight: 600; }
  .sub { font-size: .85rem; color: var(--ink3); }
  .big { font-family: var(--head); font-weight: 700; font-size: 2.6rem; line-height: 1.05; color: var(--orange-dk); margin-top: .5rem; }
  .unit { font-size: .85rem; color: var(--ink3); margin-bottom: .5rem; }
  .card ul { list-style: none; border-top: 2px solid var(--edge); }
  .card li { display: flex; justify-content: space-between; gap: .6rem; padding: .45rem 0; border-bottom: 1px solid var(--edge2); font-size: .95rem; }
  .card li b { font-family: var(--head); font-weight: 500; color: var(--rust); white-space: nowrap; }
  .also { padding-top: .6rem; font-size: .88rem; line-height: 1.55; color: #6b5d45; }
  .also strong { color: var(--ink2); }
  .closing { background: var(--navy); color: var(--cream); text-align: center; padding: 2.8rem 0; }
  .closing .label { color: var(--gold); }
  .closing .total { font-family: var(--head); font-weight: 700; font-size: clamp(2.4rem, 7vw, 3.6rem); color: var(--orange); line-height: 1.1; margin: .3rem 0; }
  .closing p { max-width: 640px; margin: 0 auto 1.3rem; color: #e9dcbd; }
  .note { text-align: center; font-size: .85rem; color: var(--ink3); padding: 1.4rem 0 0; }
  footer { text-align: center; padding: 1.8rem 1rem 2.2rem; color: var(--ink3); font-size: .85rem; }
  footer a { margin: 0 .4rem; }
  @media (max-width: 480px) {
    body { font-size: 16px; }
    .brand { font-size: 1.05rem; gap: .5rem; }
    .brand img { width: 38px; height: 38px; }
    .btn { min-height: 40px; padding: 0 .8rem; font-size: .8rem; }
  }
</style>
</head>
<body>
<header>
  <div class="wrap">
    <a class="brand" href="/" aria-label="The Rail Roster — home page"><img src="/site/img/logo-96.webp" width="44" height="44" alt=""><span>The <b>Rail</b> Roster</span></a>
    <a class="btn" href="/app/">Start free trial</a>
  </div>
</header>
<main>
  <section class="intro wrap">
    <div class="label">Scales and makers</div>
    <h1>The scales and makers in the catalog</h1>
    <p>From garden trains down to Z scale you can hold in your palm — find your scale, then your maker.</p>
  </section>
  <section class="grid wrap" aria-label="Scales">
${cards}
  </section>
  <section class="closing">
    <div class="wrap">
      <div class="label">All in one app</div>
      <div class="total">${esc(catalogCount)}</div>
      <p>items from ${esc(makersWords)}, ready to add to your list with a tap. The catalog keeps growing — and anything not in the catalog, you can add by hand in a minute.</p>
      <a class="btn" href="/app/">Start your free trial</a>
    </div>
  </section>
  <p class="note wrap">Counts are rounded down to the nearest 500. Items sold for two gauges are counted under both.</p>
</main>
<footer>
  <a href="/">Home</a> · <a href="/terms/">Terms of Service</a> · <a href="/privacy/">Privacy Policy</a> · <a href="mailto:support@therailroster.com">support@therailroster.com</a>
</footer>
</body>
</html>
`;
}

function main() {
  const counts = JSON.parse(fs.readFileSync(COUNTS, 'utf8'));
  const cfg = fs.readFileSync(path.join(ROOT, 'app', 'config.js'), 'utf8');
  const html = build(counts, readCount(cfg));
  if (process.argv.includes('--check')) {
    const now = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
    if (now !== html) { console.error('scales/index.html is out of date — run node tools/site/build-scales-page.js'); process.exit(1); }
    console.log('scales/index.html matches its counts'); return;
  }
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, html);
  console.log('wrote', path.relative(ROOT, OUT), html.length, 'bytes');
}

if (require.main === module) main();
module.exports = { build, readCount, SCALES, ROUND };
