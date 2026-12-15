// ══ tests/lib/price-words.js — the REAL price words, for suites that draw a price ══
//
// Written for pricewords (2026-12-14, PLAN_2026-11-30_PRICING_40.md). Before it,
// five suites each stubbed the price with their own typed copy
// (RR_PRICE_TEXT: '$75/year plus tax'), so a change of price meant editing five
// test files that have nothing to do with prices, and a suite could pass while
// the app said something else. Now they run the price section of app/config.js
// itself — from "const RR_PRICE_FIRST_TEXT" to the end of its window exports —
// and get back the globals it makes:
//
//   const { priceGlobals } = require('./lib/price-words');
//   Object.assign(ctx, priceGlobals({ _formatDateLong: iso => 'D(' + iso + ')' }));
//
// `extra` is anything the price section reads from the page (it reads
// _formatDateLong for the lock screen's renew-by date).
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const CFG = fs.readFileSync(path.join(__dirname, '..', '..', 'app', 'config.js'), 'utf8');
const START = 'const RR_PRICE_FIRST_TEXT';
const END = 'window.rrPriceWords = rrPriceWords;\n}';

function priceSection() {
  const a = CFG.indexOf(START), b = CFG.indexOf(END);
  if (a < 0 || b < a) throw new Error('price-words: the price section of app/config.js was not found (' + START + ' … ' + END.split('\n')[0] + ')');
  return CFG.slice(a, b + END.length);
}

const NAMES = ['RR_PRICE_TEXT', 'RR_SHOW_PRICE_TEXT', 'RR_PRICE_FIRST_TEXT', 'RR_PRICE_MEMBER_TEXT',
               'RR_PRICE_BACK_TEXT', 'RR_PRICE_TAX_TEXT', 'rrPriceFromCents', 'rrPriceCents', 'rrPriceWords'];

function priceGlobals(extra) {
  const ctx = Object.assign({ String, Number, Math, isFinite, parseFloat }, extra || {});
  ctx.window = {};
  vm.createContext(ctx);
  vm.runInContext(priceSection(), ctx);
  const out = {};
  NAMES.forEach(n => { out[n] = ctx.window[n]; });
  return out;
}

module.exports = { priceSection, priceGlobals, NAMES };
