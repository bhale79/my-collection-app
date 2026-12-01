// ═══════════════════════════════════════════════════════════════
// wizard-pdlookup.js — Personal Data Lookup Index
//
// Extracted from wizard.js in Session 110 (App Split Round 1, Chunk 2).
// Loaded BEFORE wizard.js (and others) in index.html so that all
// callers across app.js, browse.js, dashboard.js, tools.js, wizard.js
// can use these helpers.
//
// Maps "itemNum|variation" → state key for O(1) personalData lookups.
// Auto-rebuilt when personalData size changes.
//
// Globals used (defined elsewhere):
//   - state.personalData (app.js)
//   - normalizeItemNum (app.js)
// ═══════════════════════════════════════════════════════════════

let _pdIndex = {};
let _pdIndexVer = 0;
let _pdIndexRef = null;

// v0.9.922 (chunk 3): normalized exact match. Trim + uppercase BOTH sides so
// formatting drift ("2343c", "2343C ") can't silently miss a real match.
// Still a strict item+variation match — never fuzzy.
function _pdLookupKey(itemNum, variation) {
  return String(itemNum == null ? '' : itemNum).trim().toUpperCase() + '|' +
         String(variation == null ? '' : variation).trim().toUpperCase();
}

// ── v0.9.1204 (structural audit #5): ONE rule for "same variation" / "same
// item number". The pd index has always normalized (trim + upper-case) while
// a dozen render/filter sites compared raw — so a variation differing only by
// case or a trailing space matched in one code path and missed in another.
// That mismatch is the engine behind every phantom-row bug this session
// (the Williams 2321, the "53" catalog, the 3545 triple): identity decided
// differently in two places is identity decided wrongly in one of them.
// Same normalization as _pdLookupKey by construction — these call it — so
// the index and every comparison can never drift apart again.
function rrSameVar(a, b) {
  return _pdLookupKey('', a) === _pdLookupKey('', b);
}
function rrSameNum(a, b) {
  return _pdLookupKey(a, '') === _pdLookupKey(b, '');
}
if (typeof window !== 'undefined') { window.rrSameVar = rrSameVar; window.rrSameNum = rrSameNum; }

function _rebuildPdIndex() {
  const idx = {};
  Object.keys(state.personalData).forEach(k => {
    const pd = state.personalData[k];
    const lookupKey = _pdLookupKey(pd.itemNum, pd.variation);
    // If multiple copies, first one wins (findPD returns first match)
    if (!idx[lookupKey]) idx[lookupKey] = k;
  });
  _pdIndex = idx;
  _pdIndexVer = Object.keys(state.personalData).length;
  _pdIndexRef = state.personalData;
}

// v0.9.1326 (MEASURED): this function was documented as an O(1) lookup and
// was not. `Object.keys(state.personalData).length` allocates an array of
// EVERY owned item on every call, just to decide whether the index is stale —
// and findPD/findPDKey call it about 22,000 times per My Collection render.
// A CPU profile of a 2,000-item render put 5,180ms of 6,679ms sampled inside
// here. Whole render: 6,142ms, i.e. the screen locked for six seconds.
//
// The staleness test itself is right and is kept exactly as it was. It just
// does not need to run 22,000 times in one turn: nothing can mutate
// personalData between two synchronous calls inside a single render, so the
// answer is checked once per microtask turn and reused within it. The
// Promise.resolve().then() clears the flag at the end of the current turn, so
// the very next turn re-checks — no staleness window across turns.
//
// Measured (20,000 catalog rows, 50 drawn): 200 owned 271ms -> 85ms;
// 800 owned 1,539ms -> 245ms; 2,000 owned 6,142ms -> 124ms (49x). Rendered
// HTML byte-for-byte identical (SHA-256 matched over 686 rows / 2.5MB, on a
// dataset with duplicate copies, variations, stored masterKeys, a -BOX row
// and Manual-era rows).
//
// The one honest risk: code that MUTATES state.personalData and re-reads the
// index within the SAME synchronous turn would see the pre-mutation index.
// No such path exists today — every mutator goes through a save, which is
// async. If one is ever added, this is the line that will be wrong.
let _pdIdxFresh = false;
function _getPdIndex() {
  if (_pdIdxFresh && state.personalData === _pdIndexRef) return _pdIndex;
  // v0.9.922 (chunk 3): rebuild if personalData size changed (items added or
  // removed) OR the whole object was swapped by a background reload — a reload
  // with the same count previously kept serving answers from the OLD data.
  if (state.personalData !== _pdIndexRef ||
      Object.keys(state.personalData).length !== _pdIndexVer) _rebuildPdIndex();
  _pdIdxFresh = true;
  Promise.resolve().then(function () { _pdIdxFresh = false; });
  return _pdIndex;
}

// v0.9.923: SINGLE SOURCE OF TRUTH for "does this collection row match this
// typed/derived item number?" — used by the sold/for-sale picker steps so the
// picker appears exactly when a save-time findPD lookup would succeed.
// Mirrors findPD's matching: normalized exact, plus -P/-D catalog bridging.
// ── v0.9.1045 (Brad's 213) ─────────────────────────────────────────────────
// "You already own one" used to be decided on the item number alone. Lionel
// used 213 twice — a prewar cattle car and a postwar item — so photographing
// the postwar one was met with "you already have a Lionel prewar 213 cattle
// car". Same family as the Lionel/Atlas 8359 collision: a number is not an
// identity. Every owned row already stores its own era and manufacturer; this
// is the one place that compares them.
//
// Returns { pd, agrees, label } or null.
//   agrees === false means: you own something with this number, but it is a
//   DIFFERENT item — which is worth telling the user, not hiding.
function _rrEraKeyOf(v) {
  var s = String(v == null ? '' : v).trim();
  if (!s) return '';
  var low = s.toLowerCase();
  try {
    if (typeof ERAS === 'undefined') return low;
    if (ERAS[low]) return low;                       // already an era key
    for (var k in ERAS) {                            // or a label: "Lionel Postwar" / "Postwar"
      var lab = String((ERAS[k] && ERAS[k].label) || '').toLowerCase();
      if (!lab) continue;
      if (lab === low || lab.replace(/^lionel\s+/, '') === low) return k;
    }
  } catch (e) {}
  return low;                                        // 'manual' or something we don't know
}

// ══ 2026-11-30 (alreadyown — Paul Harris; [stated] Brad: "Any time we add
// something we should check") — THE "do you already own this?" rule ══════════
// ONE rule, ONE place. The Add screen's "You have this item" box (wizard.js
// _wizOwnedMount), the Photo Inbox card, the Duplicate Checker (tools.js) and
// the spreadsheet Import's preview all ask it — they used to ask two different
// rules (rrOwnedCopies matched on the number ALONE, so a Lionel 2338 listed an
// MTH 2338; rrFindOwnedCopy compared maker and era). An owned copy is the SAME
// thing when either:
//   'road'   — same Road Name AND Road Number, both filled on both sides
//              (Paul's rule; it is what tells hand-typed HO cars apart);
//   'number' — same item number (2343 / 2343P / 2343-P one family, baseItemNum)
//              and NO KNOWN difference in maker, era or road number. A blank
//              field is "cannot tell", never a difference (v0.9.1045's rule).
// Same number WITH a known difference is 'other': "same number, different item".
// Copies on the For Sale list are not counted (opts.keepForSale keeps them —
// the Photo Inbox's attach-photos picker); sold copies are not owned.
function _rrOwnNorm(s) {
  return String(s == null ? '' : s).replace(/^'+/, '').trim().toLowerCase().replace(/\s+/g, ' ');
}
// A road number as the eye reads it: no sheet apostrophe, no "#", no spaces,
// no leading zeros ("#0606" = "606"), but "0" stays "0".
function _rrOwnRoadNum(s) {
  return _rrOwnNorm(s).replace(/^#\s*/, '').replace(/\s+/g, '').replace(/^0+(?=[0-9a-z])/, '');
}
// review 2026-11-30: a "number" with no digit in it ("N/A", "?", "none", "-")
// is no number at all — it never makes a family. Lionel's modern "6-" prefix is
// one spelling (6-18319 = 18319 — the app's rule, app.js rrNumSame / RR_NUM_PREFIX).
function _rrOwnNumKey(n) {
  var s = String(n == null ? '' : n).replace(/^'+/, '').trim();
  if (!s || !/\d/.test(s)) return '';
  var pre = (typeof RR_NUM_PREFIX === 'string') ? RR_NUM_PREFIX.toLowerCase() : '';
  if (pre && s.toLowerCase().indexOf(pre) === 0 && /^\d{2}/.test(s.slice(pre.length))) s = s.slice(pre.length);
  var b = (typeof baseItemNum === 'function') ? baseItemNum(s) : s;
  return String(b == null ? '' : b).trim().toLowerCase();
}
// review 2026-11-30: which unit of a number family — baseItemNum makes 2343,
// 2343P, 2343-P, 2343T and 2343C one family, but the dummy (T / D) and the
// B-unit (C) are other pieces of an AA / ABA set than the powered unit (P or
// no letter). A box is its own kind. Lionel's P / T / C convention (rules).
function _rrOwnUnitKind(n) {
  var s = String(n == null ? '' : n).replace(/^'+/, '').trim().toUpperCase();
  if (!s) return '';
  if (/-BOX$/.test(s)) return 'box';
  if (/[0-9][-]?[TD]$/.test(s)) return 'dummy';
  if (/[0-9][-]?C$/.test(s)) return 'bunit';
  return 'powered';
}
function _rrOwnMakerAgree(a, b) {
  if (!a || !b) return true;
  return (typeof rrMakerSame === 'function') ? rrMakerSame(a, b) : a === b;
}
// What we know about one item, in the form the rule compares.
function rrOwnRec(src) {
  src = src || {};
  var era = _rrEraKeyOf(src.era);
  return {
    num: _rrOwnNumKey(src.itemNum),
    kind: _rrOwnUnitKind(src.itemNum),
    rawNum: String(src.itemNum == null ? '' : src.itemNum).replace(/^'+/, '').trim().toLowerCase(),
    maker: _rrOwnNorm(src.maker),
    era: (era === 'manual' || era === 'all') ? '' : era,
    road: _rrOwnNorm(src.roadName),
    rnum: _rrOwnRoadNum(src.roadNumber),
    variation: _rrOwnNorm(src.variation)
  };
}
function rrOwnRecOfPd(p) {
  p = p || {};
  return rrOwnRec({ itemNum: p.itemNum, maker: p.manufacturer, era: p.era, roadName: p.roadName, roadNumber: p.roadNumber, variation: p.variation });
}
// THE rule, for two records: 'road' | 'number' | 'other' | ''.
// Makers compare by the app's one maker rule (config.js rrMakerSame: "M.T.H." =
// "MTH", "Walthers" = "Walthers Mainline", a product-line word is no information).
// review 2026-11-30: a road name + number match also needs the makers to agree —
// an MTH O-gauge Union Pacific 4014 is not a Kato N-scale Union Pacific 4014.
function rrOwnSame(a, b) {
  if (!a || !b) return '';
  var makerOk = _rrOwnMakerAgree(a.maker, b.maker);
  if (a.road && a.rnum && b.road && b.rnum && a.road === b.road && a.rnum === b.rnum && makerOk) return 'road';
  if (a.num && b.num && a.num === b.num) {
    var clash = !makerOk
             || (a.era && b.era && a.era !== b.era)
             || (a.rnum && b.rnum && a.rnum !== b.rnum)
             || (a.kind && b.kind && a.kind !== b.kind);
    return clash ? 'other' : 'number';
  }
  return '';
}
// The owned copies, indexed by number family and by road name + number.
// Built fresh on each ask (a few ms for thousands of rows) — a cache would go
// stale the moment a copy is edited in place. A caller asking many times in a
// row (the Import preview, the Duplicate Checker) builds it once and passes it.
function rrOwnIndexBuild(opts) {
  opts = opts || {};
  var st = (typeof state !== 'undefined' && state) ? state : ((typeof window !== 'undefined' && window.state) || {});
  var pdm = st.personalData || {}, fs = st.forSaleData || {};
  var onSale = {};
  if (!opts.keepForSale) {
    Object.keys(fs).forEach(function (k) {
      var e = fs[k];
      var inv = String((e && e.inventoryId) || '').trim();
      if (inv) onSale[inv] = true;
      if (k) onSale[String(k).trim()] = true;
    });
  }
  var idx = { byNum: {}, byRoad: {}, all: [], onSale: 0 };
  Object.keys(pdm).forEach(function (k) {
    var p = pdm[k];
    if (!p || !p.owned) return;
    var inv = String(p.inventoryId || '').trim();
    if (!opts.keepForSale && inv && onSale[inv]) { idx.onSale++; return; }
    var rec = rrOwnRecOfPd(p);
    var e = { key: k, pd: p, rec: rec };
    idx.all.push(e);
    if (rec.num) (idx.byNum[rec.num] = idx.byNum[rec.num] || []).push(e);
    if (rec.road && rec.rnum) { var rk = rec.road + '|' + rec.rnum; (idx.byRoad[rk] = idx.byRoad[rk] || []).push(e); }
  });
  return idx;
}
// cand = { itemNum, maker, era, roadName, roadNumber } → { matches, others }.
//   matches: [{ pd, key, why: 'road'|'number', exact }] — exact number first,
//            then by variation; others: [{ pd, key }] (same number, different item).
function rrOwnedMatches(cand, opts) {
  opts = opts || {};
  var out = { matches: [], others: [] };
  try {
    var c = rrOwnRec(cand);
    // Adding a BOX on its own: the box is not "this item" (the Add screen's
    // box line says whether the box is already in the collection — v0.9.1431).
    // The Duplicate Checker still pairs two boxes: it asks rrOwnSame directly.
    if (/-box$/i.test(c.rawNum)) c.num = '';
    if (!c.num && !(c.road && c.rnum)) return out;
    var idx = opts.index || rrOwnIndexBuild(opts);
    var pool = [];
    if (c.num && idx.byNum[c.num]) pool = pool.concat(idx.byNum[c.num]);
    if (c.road && c.rnum && idx.byRoad[c.road + '|' + c.rnum]) pool = pool.concat(idx.byRoad[c.road + '|' + c.rnum]);
    var seen = {};
    pool.forEach(function (e) {
      if (seen[e.key]) return;
      seen[e.key] = true;
      if (opts.skipKey && e.key === opts.skipKey) return;
      var why = rrOwnSame(c, e.rec);
      if (why === 'road' || why === 'number') out.matches.push({ pd: e.pd, key: e.key, why: why, exact: !!(c.rawNum && e.rec.rawNum === c.rawNum) });
      else if (why === 'other') out.others.push({ pd: e.pd, key: e.key });
    });
    out.matches.sort(function (a, b) {
      return (b.exact - a.exact)
        || String(a.pd.variation || '').localeCompare(String(b.pd.variation || ''), undefined, { numeric: true });
    });
  } catch (e) { console.warn('[rrOwnedMatches]', e); }
  return out;
}
// The matching copies alone. A bare number still works (cand = { itemNum }) —
// with nothing else known there is no difference to find, so every copy of
// that number family is listed, as before.
function rrOwnedCopies(cand, opts) {
  if (cand == null || typeof cand !== 'object') cand = { itemNum: cand };
  return rrOwnedMatches(cand, opts).matches;
}
// A short name for an owned copy: "Lionel Postwar 2338 Diesel", or for a
// hand-typed car with no number, "Walthers · GTW 40813".
function rrOwnLabel(p) {
  p = p || {};
  var eraLabel = '';
  try {
    var k = _rrEraKeyOf(p.era);
    eraLabel = (k && k !== 'manual' && typeof ERAS !== 'undefined' && ERAS[k] && ERAS[k].label) ? ERAS[k].label : '';
  } catch (e) {}
  var who = eraLabel || String(p.manufacturer || '').trim();
  var road = [String(p.roadName || '').trim(), String(p.roadNumber || '').replace(/^'+/, '').trim()].filter(Boolean).join(' ');
  var num = String(p.itemNum || '').replace(/^'+/, '').trim();
  return [who, num, num ? (p.itemType || '') : road].filter(Boolean).join(' ').trim() || road;
}

// v0.9.1045's answer, now from the one rule: { pd, agrees, label } or null.
// agrees === false: you own something with this number, but a DIFFERENT item.
function rrFindOwnedCopy(num, master) {
  try {
    var cand = { itemNum: num };
    if (master) {
      cand.era = master._era || master.era || '';
      cand.maker = (typeof rrMakerOf === 'function') ? (rrMakerOf({ row: master }) || '') : (master.manufacturer || '');
      if (!cand.maker && master._era && typeof _manufacturerOfEra === 'function') {
        try { cand.maker = _manufacturerOfEra(master._era) || ''; } catch (e) {}
      }
    }
    var r = rrOwnedMatches(cand);
    var hit = r.matches[0] || null, agrees = true;
    if (!hit && r.others[0]) { hit = r.others[0]; agrees = false; }
    if (!hit) return null;
    return { pd: hit.pd, agrees: agrees, label: rrOwnLabel(hit.pd) };
  } catch (e) {
    console.warn('[rrFindOwnedCopy]', e);
    return null;
  }
}
if (typeof window !== 'undefined') {
  window.rrOwnRec = rrOwnRec; window.rrOwnRecOfPd = rrOwnRecOfPd; window.rrOwnSame = rrOwnSame;
  window.rrOwnIndexBuild = rrOwnIndexBuild; window.rrOwnedMatches = rrOwnedMatches;
  window.rrOwnedCopies = rrOwnedCopies; window.rrOwnLabel = rrOwnLabel;
}
if (typeof window !== 'undefined') { window.rrFindOwnedCopy = rrFindOwnedCopy; window._rrEraKeyOf = _rrEraKeyOf; }

function pdItemNumMatches(pd, query) {
  const q = String(query == null ? '' : query).trim().toUpperCase();
  if (!q) return false;
  const n = String((pd && pd.itemNum) || '').trim().toUpperCase();
  return n === q || n === q + '-P' || n === q + '-D';
}

// v0.9.1240 (identity audit, finding K2): the candidate copies for a sale.
//
// This existed in three shapes: the picker step's skipIf listed them one way,
// the picker itself listed them another (deduping per copy), and the SAVE path
// did not list them at all — it called findPDKey, which is documented as
// first-one-wins and cannot see a second copy of the same number and variation
// because the lookup index holds one key per number+variation.
//
// So: one reader. A sale is about a COPY, and this is the list of copies the
// number could mean. If it has one entry, that is knowledge. If it has more,
// only the user can say which — and the picker is how they say it.
function soldCopyKeys(itemNum) {
  var out = [], seen = {};
  if (typeof state === 'undefined' || !state.personalData) return out;
  Object.keys(state.personalData).forEach(function (k) {
    var pd = state.personalData[k];
    if (!pd || !pd.owned) return;
    if (!pdItemNumMatches(pd, itemNum)) return;
    // A box is an accessory of an item, never a thing you sell on its own.
    if (String(pd.itemNum || '').toUpperCase().endsWith('-BOX')) return;
    // One entry per physical copy — the same dedupe the picker draws with.
    var dk = pd.inventoryId || (pd.itemNum + '|' + (pd.variation || ''));
    if (seen[dk]) return;
    seen[dk] = 1;
    out.push(k);
  });
  return out;
}
if (typeof window !== 'undefined') window.soldCopyKeys = soldCopyKeys;

// ── v0.9.1761 (Brad, after the 6-24177 loss: "make sure we don't have any issues
// like this where we are not using the item inventory id to select rows") ──────
//
// findPD / findPDKey answer "which copy?" with ONE key, because the index holds
// one key per number+variation. When the user owns two of the same thing that
// answer is a coin flip, and it is the engine behind every wrong-copy bug: the
// Remove that deleted his original 6-24177, the photo-folder link that lands on
// the other row, the set/tender cross-links.
//
// The honest answer to "which copy?" is a LIST. This is that list — the exact
// set of owned copies findPDKey could have picked from, matched the same
// normalized way (and through the same -P/-D catalog bridging), so the two can
// never drift apart. Callers that must act on ONE copy take an id from here or
// ask the user; they never take the first.
// Pass anyVariation = true where the caller genuinely has only a number in
// hand (the camera icon on a catalog row, say) — then every variation of that
// number counts as a candidate, which is the safe direction: more candidates
// means "ask", never "guess".
function rrOwnedCopyKeys(itemNum, variation, anyVariation) {
  var out = [];
  if (typeof state === 'undefined' || !state || !state.personalData) return out;
  var n = String(itemNum == null ? '' : itemNum).trim();
  if (!n) return out;
  var want = { };
  want[_pdLookupKey(n, variation)] = 1;
  want[_pdLookupKey(n + '-P', variation)] = 1;
  want[_pdLookupKey(n + '-D', variation)] = 1;
  Object.keys(state.personalData).forEach(function (k) {
    var pd = state.personalData[k];
    if (!pd || !pd.owned) return;
    if (anyVariation) {
      var pn = String(pd.itemNum == null ? '' : pd.itemNum).trim();
      if (rrSameNum(pn, n) || rrSameNum(pn, n + '-P') || rrSameNum(pn, n + '-D')) out.push(k);
      return;
    }
    if (want[_pdLookupKey(pd.itemNum, pd.variation)]) out.push(k);
  });
  // Stable order, so "Copy 1 of 2" means the same copy on every render. Row
  // order is how the sheet reads; a row-less copy sorts last.
  out.sort(function (a, b) {
    var ra = Number((state.personalData[a] || {}).row) || 999999;
    var rb = Number((state.personalData[b] || {}).row) || 999999;
    if (ra !== rb) return ra - rb;
    return String(a) < String(b) ? -1 : 1;
  });
  return out;
}
if (typeof window !== 'undefined') window.rrOwnedCopyKeys = rrOwnedCopyKeys;

// The copy's Inventory ID when the number names exactly ONE owned copy; '' when
// it names none or several. Used where the code has only a number in hand and
// must not guess — an empty answer means "say which", not "use the first".
function rrCopyInvFor(itemNum, variation, anyVariation) {
  var keys = rrOwnedCopyKeys(itemNum, variation, anyVariation);
  if (keys.length !== 1) return '';
  var pd = state.personalData[keys[0]];
  return (pd && pd.inventoryId) ? String(pd.inventoryId) : '';
}
if (typeof window !== 'undefined') window.rrCopyInvFor = rrCopyInvFor;

function findPD(itemNum, variation) {
  const idx = _getPdIndex();
  const key = idx[_pdLookupKey(itemNum, variation)];
  if (key && state.personalData[key]) return state.personalData[key];
  // Fallback: try with -P and -D suffixes (AA/AB units stored as 210-P, 210-D)
  const keyP = idx[_pdLookupKey(String(itemNum == null ? '' : itemNum).trim() + '-P', variation)];
  if (keyP && state.personalData[keyP]) return state.personalData[keyP];
  const keyD = idx[_pdLookupKey(String(itemNum == null ? '' : itemNum).trim() + '-D', variation)];
  if (keyD && state.personalData[keyD]) return state.personalData[keyD];
  return null;
}

// Find a collection item by item number (for IS grouping logic)
function _findCollectionItemByNum(itemNum) {
  if (!itemNum) return null;
  const norm = normalizeItemNum(itemNum.trim());
  return Object.values(state.personalData).find(p =>
    normalizeItemNum(p.itemNum || '') === norm
  ) || null;
}

function findPDKey(itemNum, variation) {
  const idx = _getPdIndex();
  const key = idx[_pdLookupKey(itemNum, variation)];
  if (key && state.personalData[key]) return key;
  // Fallback: try with -P and -D suffixes
  const keyP = idx[_pdLookupKey(String(itemNum == null ? '' : itemNum).trim() + '-P', variation)];
  if (keyP && state.personalData[keyP]) return keyP;
  const keyD = idx[_pdLookupKey(String(itemNum == null ? '' : itemNum).trim() + '-D', variation)];
  if (keyD && state.personalData[keyD]) return keyD;
  return null;
}

// Find personalData key by row number — used to disambiguate multiple copies
//
// v0.9.1252 (row-identity audit, finding 11): the row is a POSITION, and the
// callers get it from markup rendered earlier, so it can be stale. It used to
// fall through to findPDKey() on a miss — and findPDKey is first-one-wins, so
// with several copies of the same number a stale row silently selected a
// DIFFERENT copy and then removed or sold it.
//
// Same rule as the photo crop in v0.9.1238: without an id, be sure or do
// nothing. A miss now falls back only when there is exactly ONE candidate and
// therefore nothing to get wrong; with several it returns null so the caller
// asks rather than guesses.
function findPDKeyByRow(itemNum, variation, row) {
  if (!row) return findPDKey(itemNum, variation);
  // v0.9.922 (chunk 3): same normalized comparison as the index.
  const want = _pdLookupKey(itemNum, variation);
  const all = Object.keys(state.personalData).filter(k => {
    const pd = state.personalData[k];
    return _pdLookupKey(pd.itemNum, pd.variation) === want;
  });
  const exact = all.find(k => state.personalData[k].row == row);
  if (exact) return exact;
  if (all.length === 1) return all[0];
  if (all.length > 1) {
    console.warn('[findPDKeyByRow] row ' + row + ' no longer matches any of the ' +
      all.length + ' copies of ' + itemNum + ' — refusing to guess which one.');
    return null;
  }
  return findPDKey(itemNum, variation);
}
