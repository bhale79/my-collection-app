// ══ tests/pricewords_tests.js — the price words, from ONE place ═══════════
//
// pricewords (2026-12-14, PLAN_2026-11-30_PRICING_40.md go-live item 2).
// [stated] Brad 2026-11-30: $75 the first year, $40 a year after; a past member
// who comes back pays $50 for that year; one who renews within about a month
// keeps $40. [stated] 2026-12-14 14:03 CT "yes" to these words:
//
//   welcome      "… then $75 for your first year and $40 a year after that, plus tax."
//   trial bar    "… then your card is charged $75 for your first year, plus tax."
//   Preferences  trial  "Then $75 for your first year, $40 a year after, plus tax."
//                paying "Renews <date> — <what Stripe will REALLY charge>/year plus tax."
//                       (the relay's yearCents; no price at all when it is not known)
//   lock screen  renewKind member       "Renew by <date> to keep your $40-a-year member price, plus tax."
//                renewKind welcome_back "Welcome back: $50 for this year, then $40 a year, plus tax."
//                none                   "$75 for your first year, then $40 a year, plus tax."
//   website      "$75 your first year, then $40 a year plus tax"; the price box
//                "$75" / "your first year, plus tax" / "then $40 a year"
//
//   A  config.js: each amount typed ONCE; the words for every place
//   B  cents ↔ dollars
//   C  the app's screens, run for real (vault.js lock / welcome / trial bar,
//      prefs.js My Subscription) — every answer the relay can give
//   D  the website's price reader, run for real against config.js
//   E  source rules: no amount typed in vault.js / prefs.js / the website;
//      the remembered answer keeps the price fields
//   T  the Terms page (section 3) states the same amounts as config.js, and
//      says the app LOCKS when a membership lapses ([stated] Brad 14:14 CT "yes")
//   X  planted offenders — each rule can fail
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { plantsOn, plantsSkipped } = require('./lib/plants');
const { priceGlobals, priceSection } = require('./lib/price-words');

let pass = 0, fail = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; console.log('  PASS  ' + name); }
  else { fail++; console.log('  FAIL  ' + name + (extra !== undefined ? '  -> ' + JSON.stringify(extra).slice(0, 500) : '')); }
}
const ROOT = path.join(__dirname, '..');
const rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const CFG = rd('app/config.js'), VAULT = rd('app/vault.js'), PREFS = rd('app/prefs.js'), SITE = rd('index.html');
const D = iso => 'D(' + iso + ')';
const P = priceGlobals({ _formatDateLong: D });

// ── A. config.js ───────────────────────────────────────────────────────────
console.log('A. config.js — the amounts and the words');
const AMOUNTS = { RR_PRICE_FIRST_TEXT: '$75', RR_PRICE_MEMBER_TEXT: '$40', RR_PRICE_BACK_TEXT: '$50' };
for (const [k, v] of Object.entries(AMOUNTS)) {
  ok(k + " = '" + v + "' (a plain one-line const, so the website can read it)", new RegExp('^const ' + k + "\\s*=\\s*'\\" + v + "';", 'm').test(CFG) && P[k] === v, P[k]);
}
ok("RR_PRICE_TAX_TEXT = 'plus tax'", /^const RR_PRICE_TAX_TEXT\s*=\s*'plus tax';/m.test(CFG) && P.RR_PRICE_TAX_TEXT === 'plus tax');
ok("RR_SHOW_PRICE_TEXT unchanged: '$60 first year plus tax'", /^const RR_SHOW_PRICE_TEXT\s*=\s*'\$60 first year plus tax';/m.test(CFG));
const typedOnce = (src, amt) => (src.match(new RegExp("'\\" + amt + "'", 'g')) || []).length;
ok('each amount is typed exactly ONCE in config.js ($75, $40, $50)', ['$75', '$40', '$50'].every(a => typedOnce(CFG, a) === 1), ['$75', '$40', '$50'].map(a => typedOnce(CFG, a)));
ok('RR_PRICE_TEXT (the one-line summary) is BUILT from the amounts', P.RR_PRICE_TEXT === '$75 your first year, then $40/year plus tax' && /const RR_PRICE_TEXT = RR_PRICE_FIRST_TEXT \+/.test(CFG), P.RR_PRICE_TEXT);
const W = (k, r) => P.rrPriceWords(k, r);
ok('join     → "$75 for your first year and $40 a year after that, plus tax"', W('join') === '$75 for your first year and $40 a year after that, plus tax', W('join'));
ok('trialbar → "$75 for your first year, plus tax"', W('trialbar') === '$75 for your first year, plus tax', W('trialbar'));
ok('trialrow → "$75 for your first year, $40 a year after, plus tax"', W('trialrow') === '$75 for your first year, $40 a year after, plus tax', W('trialrow'));
ok('after    → "$40 a year"', W('after') === '$40 a year', W('after'));
ok('show     → "$60 first year plus tax, then $40 a year"', W('show') === '$60 first year plus tax, then $40 a year', W('show'));
ok('yearly, Stripe says 7500 → "$75/year plus tax"', W('yearly', { yearCents: 7500 }) === '$75/year plus tax');
ok('yearly, Stripe says 4000 (moved to the member price) → "$40/year plus tax"', W('yearly', { yearCents: 4000 }) === '$40/year plus tax');
ok('yearly, not known → "" (never a guess)', W('yearly', {}) === '' && W('yearly') === '' && W('yearly', { yearCents: 0 }) === '');
ok('lock, member + date → "Renew by D(2027-01-13) to keep your $40-a-year member price, plus tax."', W('lock', { renewKind: 'member', renewUntil: '2027-01-13' }) === 'Renew by D(2027-01-13) to keep your $40-a-year member price, plus tax.', W('lock', { renewKind: 'member', renewUntil: '2027-01-13' }));
ok('lock, member, no date → "Renew now to keep your $40-a-year member price, plus tax."', W('lock', { renewKind: 'member' }) === 'Renew now to keep your $40-a-year member price, plus tax.');
ok('lock, welcome_back → "Welcome back: $50 for this year, then $40 a year, plus tax."', W('lock', { renewKind: 'welcome_back' }) === 'Welcome back: $50 for this year, then $40 a year, plus tax.');
ok('lock, no renewKind (never paid, or the $40/$50 links not on yet) → "$75 for your first year, then $40 a year, plus tax."', W('lock', {}) === '$75 for your first year, then $40 a year, plus tax.' && W('lock') === W('lock', {}));
ok('an unknown kind → ""', W('nonsense') === '');

// ── B. cents ↔ dollars ─────────────────────────────────────────────────────
console.log('B. cents and dollars');
const F = P.rrPriceFromCents, C = P.rrPriceCents;
ok('4000 → "$40", 7500 → "$75", 7950 → "$79.50", 5 → "$0.05"', F(4000) === '$40' && F(7500) === '$75' && F(7950) === '$79.50' && F(5) === '$0.05', [F(4000), F(7500), F(7950), F(5)]);
ok('0, negative, blank, words → ""', F(0) === '' && F(-100) === '' && F(undefined) === '' && F('x') === '');
ok('"$40" → 4000, "$79.50" → 7950, "" → 0', C('$40') === 4000 && C('$79.50') === 7950 && C('') === 0 && C(null) === 0);
ok('round trip for each amount in config.js', ['$75', '$40', '$50'].every(a => F(C(a)) === a));

// ── C. the app's screens, for real ─────────────────────────────────────────
console.log('C. the screens');
const SUB = VAULT.slice(VAULT.indexOf('window._subState = null;'),
                        VAULT.indexOf("if (typeof window !== 'undefined') { window.subCheck = subCheck; window._subApply = _subApply; }"));
function page(answer) {
  const body = { children: [], appendChild(c) { this.children.push(c); c._parent = this; return c; } };
  const el = tag => ({ tagName: tag, id: '', style: {}, attrs: {}, children: [], innerHTML: '', textContent: '', href: '',
    setAttribute(k, v) { this.attrs[k] = v; }, appendChild(c) { this.children.push(c); return c; },
    remove() { const p = this._parent; if (p) p.children = p.children.filter(x => x !== this); } });
  const ctx = Object.assign({
    console: { warn() {}, log() {} }, JSON, String, Number, Date, Math, encodeURIComponent, URLSearchParams,
    document: { body, createElement: el, getElementById: id => body.children.find(c => c.id === id) || null },
    sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    localStorage: { getItem: () => null, setItem() {} },
    location: { search: '', pathname: '/app/', hash: '' }, history: { replaceState() {} },
    setTimeout: () => 0, showToast() {}, state: { user: { email: 'pat@gmail.com' }, personalSheetId: 'S' },
    ADMIN_EMAIL: 'support@therailroster.com', ONBOARD_UI: {}, _formatDateLong: D, _formatDate: D, rrIsRealOwner: () => false,
    CustomEvent: function () {},
  }, priceGlobals({ _formatDateLong: D }));
  ctx.window = ctx; ctx.dispatchEvent = () => {};
  vm.createContext(ctx); vm.runInContext(SUB, ctx);
  ctx._subApply(Object.assign({ status: 200, enforce: true, payLink: 'https://buy.stripe.com/P', renewLink: 'https://buy.stripe.com/R', portalLink: '' }, answer));
  const scr = body.children.find(c => c.id === 'sub-screen'), bar = body.children.find(c => c.id === 'sub-banner');
  return { screen: scr ? scr.innerHTML : '', bar: bar ? bar.children.map(c => c.textContent).join(' ') : '' };
}
{ const h = page({ sub: 'none' }).screen;
  ok('welcome: "then $75 for your first year and $40 a year after that, plus tax."', /, then \$75 for your first year and \$40 a year after that, plus tax\. Cancel any time/.test(h), h.slice(0, 400)); }
{ const h = page({ sub: 'none', showMode: true }).screen;
  ok('show welcome: "$60 first year plus tax, then $40 a year."', /\$60 first year plus tax<\/strong>, then \$40 a year\. Show-only/.test(h), h.slice(0, 400)); }
{ const b = page({ sub: 'trial', daysLeft: 3, trialEnds: '2026-12-30' }).bar;
  ok('trial bar: "then your card is charged $75 for your first year, plus tax."', /ends D\(2026-12-30\) — then your card is charged \$75 for your first year, plus tax\./.test(b), b); }
{ const h = page({ sub: 'expired' }).screen;
  ok('lock, no renewKind: $75 first year, then $40', /\$75 for your first year, then \$40 a year, plus tax\./.test(h), h.slice(0, 600)); }
{ const h = page({ sub: 'expired', renewKind: 'member', renewUntil: '2027-01-13' }).screen;
  ok('lock, renewKind member: renew by the date, keep $40 — and no $75 anywhere', /Renew by D\(2027-01-13\) to keep your \$40-a-year member price, plus tax\./.test(h) && !/\$75/.test(h), h.slice(0, 600)); }
{ const h = page({ sub: 'expired', renewKind: 'welcome_back' }).screen;
  ok('lock, renewKind welcome_back: $50 this year, then $40', /Welcome back: \$50 for this year, then \$40 a year, plus tax\./.test(h) && !/\$75/.test(h), h.slice(0, 600)); }
{ const h = page({ sub: 'expired', renewKind: 'welcome_back' }).screen;
  ok('lock: the Renew button still goes to the link the relay handed over', h.indexOf('https://buy.stripe.com/R?locked_prefilled_email=') >= 0); }

// prefs.js My Subscription row
const rowSrc = PREFS.slice(PREFS.indexOf('function _prefsSubRowHtml()'), PREFS.indexOf("if (typeof window !== 'undefined') {\n  window._prefsSubRowHtml = _prefsSubRowHtml"));
function row(s, plan) {
  const ctx = Object.assign({ window: { _subState: s }, state: { user: { email: 'pat@gmail.com' } }, String, encodeURIComponent,
    _formatDateLong: D, rrPlan: () => plan || 'regular', RR_PLAN_PRO: 'pro', RR_PLAN_LITE: 'lite', RR_PLAN_WORDS: { pro: 'Pro', lite: 'Pro Lite' } },
    priceGlobals({ _formatDateLong: D }));
  vm.createContext(ctx);
  vm.runInContext(rowSrc + '\nwindow.f = _prefsSubRowHtml;', ctx);
  return String(ctx.window.f()).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}
ok('Preferences, trial: "Then $75 for your first year, $40 a year after, plus tax."', /Free trial — ends D\(2026-12-30\)\. Then \$75 for your first year, \$40 a year after, plus tax\./.test(row({ sub: 'trial', trialEnds: '2026-12-30' })), row({ sub: 'trial', trialEnds: '2026-12-30' }));
ok('Preferences, paying at $75: "Renews … — $75/year plus tax."', /Renews D\(2027-10-24\) — \$75\/year plus tax\./.test(row({ sub: 'active', paidThrough: '2027-10-24', yearCents: 7500 })));
ok('Preferences, paying at $40: "Renews … — $40/year plus tax."', /Renews D\(2027-10-24\) — \$40\/year plus tax\./.test(row({ sub: 'active', paidThrough: '2027-10-24', yearCents: 4000 })));
ok('Preferences, price not known: "Renews …." with no price', row({ sub: 'active', paidThrough: '2027-10-24' }) === 'My Subscription Renews D(2027-10-24).', row({ sub: 'active', paidThrough: '2027-10-24' }));
ok('Preferences, Pro: no price even when Stripe says one', /^My Subscription Pro — Renews D\(2027-10-24\)\.$/.test(row({ sub: 'active', paidThrough: '2027-10-24', yearCents: 7500 }, 'pro')), row({ sub: 'active', paidThrough: '2027-10-24', yearCents: 7500 }, 'pro'));
ok('Preferences, Pro trial: no price', !/\$/.test(row({ sub: 'trial', trialEnds: '2026-12-30' }, 'pro')));

// ── D. the website's price reader ──────────────────────────────────────────
console.log('D. the website');
const a = SITE.indexOf("fetch('/app/config.js'"), b = SITE.indexOf('.catch(function () {});', a);
const READER = SITE.slice(a, b + '.catch(function () {});'.length);
function site(cfgSrc) {
  const els = {}, slots = ['price', 'showprice', 'count', 'price-main', 'price-tax', 'then', 'member', 'showprice-main', 'showprice-tax'];
  slots.forEach(k => { els[k] = [{ k, textContent: '', getAttribute: () => k }]; });
  const all = [].concat(...Object.values(els));
  const attrs = {};
  let done;
  const finished = new Promise(z => { done = z; });
  const thenable = v => ({ then(f) { try { const r = f(v); return (r && r.then) ? r : thenable(r); } catch (e) { return { then() { return this; }, catch(g) { g(e); done(); return this; } }; } }, catch() { done(); return this; } });
  const ctx = { RegExp, Array, String, document: { querySelectorAll: () => all, documentElement: { setAttribute: (k, v) => { attrs[k] = v; } } },
    fetch: () => thenable({ ok: true, text: () => cfgSrc }), showAd() {}, CFG: null };
  vm.createContext(ctx);
  vm.runInContext('var CFG; function showAd(){}\n' + READER, ctx);
  const t = {}; all.forEach(e => { t[e.k] = e.textContent; });
  return { t, loaded: attrs['data-cfg-loaded'] };
}
ok('the website reader was found in index.html', a > 0 && b > a, [a, b]);
{ const s = site(CFG);
  ok('site headline: "$75 your first year, then $40 a year plus tax"', s.t.price === '$75 your first year, then $40 a year plus tax', s.t);
  ok('site price box: "$75" / "your first year, plus tax" / "then $40 a year"', s.t['price-main'] === '$75' && s.t['price-tax'] === 'your first year, plus tax' && s.t.then === 'then $40 a year', s.t);
  ok('site show line: "$60 first year plus tax" … "then $40 a year"', s.t.showprice === '$60 first year plus tax' && s.t.member === '$40 a year' && s.t['showprice-main'] === '$60 first year' && s.t['showprice-tax'] === 'plus tax', s.t);
  ok('site marks itself loaded (data-cfg-loaded = 1)', s.loaded === '1', s.loaded); }
ok('the site price box has a slot for "then $40 a year" (data-cfg="then")', /<div class="pthen" data-cfg="then"><\/div>/.test(SITE));
ok('the show lines say "then <member>", never the whole first-year summary', (SITE.match(/then <span data-cfg="member"><\/span>/g) || []).length === 2 && !/then <span data-cfg="price">/.test(SITE));

// ── E. source rules ────────────────────────────────────────────────────────
console.log('E. source rules');
const noCode = s => s.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
const typesAmount = s => /\$(75|40|50|60)\b/.test(noCode(s));
const prefsFn = rowSrc;
ok('vault.js subscription screens type no amount', !typesAmount(SUB));
ok('prefs.js My Subscription types no amount', !typesAmount(prefsFn));
const siteBody = SITE.replace(/<!--[\s\S]*?-->/g, '');
ok('the website types no subscription amount (it reads config.js)', !/\$(75|40|50|60)\b/.test(noCode(siteBody.slice(siteBody.indexOf('<body')))), (noCode(siteBody.slice(siteBody.indexOf('<body'))).match(/.{40}\$(75|40|50|60)\b.{20}/) || [''])[0]);
const remember = VAULT.slice(VAULT.indexOf('function _subRememberAnswer'), VAULT.indexOf('function _subNoAnswer'));
ok('the remembered answer keeps yearCents, renewKind and renewUntil (an outage keeps the right words)', ['yearCents', 'renewKind', 'renewUntil'].every(k => remember.indexOf("'" + k + "'") >= 0));
ok('the price section of config.js is one block the tests can run (tests/lib/price-words.js)', priceSection().length > 500);

// ── T. the Terms page says the app's prices ──────────────────────────────
console.log('T. the Terms page');
const TERMS = rd('terms/index.html');
const termsText = h => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
// the amounts the Terms page states, read from its words — compared with config.js, so neither can drift alone
const termsPrices = h => {
  const t = termsText(h);
  const sub = t.match(/Subscription: (\$\d+(?:\.\d\d)?) for your first year, then (\$\d+(?:\.\d\d)?) per year after that/);
  const back = t.match(/keep the (\$\d+(?:\.\d\d)?) member price; after that, coming back costs (\$\d+(?:\.\d\d)?) for that first year back, then (\$\d+(?:\.\d\d)?) per year/);
  return { first: sub && sub[1], member: sub && sub[2], keep: back && back[1], back: back && back[2], after: back && back[3] };
};
const termsAgree = (h, P) => { const x = termsPrices(h);
  return x.first === P.RR_PRICE_FIRST_TEXT && x.member === P.RR_PRICE_MEMBER_TEXT && x.keep === P.RR_PRICE_MEMBER_TEXT
      && x.back === P.RR_PRICE_BACK_TEXT && x.after === P.RR_PRICE_MEMBER_TEXT; };
ok('Terms: "$75 for your first year, then $40 per year after that" — the same amounts as config.js', termsAgree(TERMS, P), termsPrices(TERMS));
ok('Terms: the lapse line says the app LOCKS (not the old "view-and-export-only")', /If your subscription lapses: the app locks\./.test(termsText(TERMS)) && !/view-and-export-only/.test(TERMS));
ok('Terms: the 30-day keep-$40 window matches the relay\'s default grace (member_grace_days 30)', /Renew within 30 days of the end of a paid year/.test(termsText(TERMS)));

// ── X. planted ─────────────────────────────────────────────────────────────
if (plantsOn()) {
  console.log('X. planted offenders');
  ok('PLANTED: a second "$40" typed in config.js is caught', typedOnce(CFG + "\nconst X = '$40';", '$40') === 2);
  ok('PLANTED: a typed amount in vault.js is caught', typesAmount(SUB + "\nmsg = 'renew for $40';"));
  ok('PLANTED: a typed amount in prefs.js is caught', typesAmount(prefsFn + "\nline += ' $75';"));
  ok('PLANTED: a typed amount on the website is caught', /\$(75|40|50|60)\b/.test(noCode('<body><b>$40 a year</b>')));
  { const bad = CFG.replace("case 'yearly': {\n      var amt = rrPriceFromCents(r.yearCents);\n      return amt ? amt + '/year ' + tax : '';",
                            "case 'yearly': {\n      var amt = rrPriceFromCents(r.yearCents) || first;\n      return amt ? amt + '/year ' + tax : '';");
    ok('PLANTED (setup): the yearly-price line was found to plant into', bad !== CFG);
    const ctx = { window: {}, String, Number, Math, isFinite, parseFloat };
    vm.createContext(ctx); vm.runInContext(bad.slice(bad.indexOf('const RR_PRICE_FIRST_TEXT'), bad.indexOf('window.rrPriceWords = rrPriceWords;\n}') + 40), ctx);
    ok('PLANTED: a yearly price that GUESSES $75 when Stripe did not say is caught', ctx.window.rrPriceWords('yearly', {}) !== ''); }
  { const s = site(CFG.replace("const RR_PRICE_MEMBER_TEXT = '$40';", "const RR_PRICE_MEMBER_TEXT = '$45';"));
    ok('PLANTED: change the member amount in config.js → the website follows it ($45)', s.t.then === 'then $45 a year' && /\$45 a year/.test(s.t.price), s.t); }
  { const s = site(CFG.replace("const RR_PRICE_FIRST_TEXT  = '$75';", "const RR_PRICE_FIRST_TEXT  = 75;"));
    ok('PLANTED: an amount that is not a plain quoted const → the site does NOT mark itself loaded', s.loaded === '0', s); }
  const noRem = remember.replace("'yearCents', 'renewKind', 'renewUntil'", "");
  ok('PLANTED: the remembered answer dropping the price fields is caught', !['yearCents', 'renewKind', 'renewUntil'].every(k => noRem.indexOf("'" + k + "'") >= 0));
  ok('PLANTED: the Terms page left at "$75 per year" is caught', !termsAgree(TERMS.replace('$75 for your first year, then $40 per year after that', '$75 per year'), P));
  ok('PLANTED: the member price changed in config.js but not on the Terms page is caught', !termsAgree(TERMS, Object.assign({}, P, { RR_PRICE_MEMBER_TEXT: '$45' })));
} else plantsSkipped(12);

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
