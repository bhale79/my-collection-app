// 2026-12-08 (itempagetidy): the item page's Record Sale, List for Sale, Upgrade,
// Duplicate, Move, Break Up and Remove buttons live in two drop-downs ("Sell or
// Upgrade ▾", "Manage Item ▾"). A real tap has to open the menu first. These open the
// menu that holds a button and leave the button visible in it, the way a person gets to
// it. JS el.click() on the pooled button still works without them (the button is the
// same element, kept in a hidden pool).
//
//   IN_PAGE  — a function body string for page.evaluate: revealItemButton(sel) → el|null
//   reveal(pg, sel) — Playwright: opens the right menu; returns true when sel is visible
const IN_PAGE = `
window.revealItemButton = function (sel) {
  var all = Array.prototype.slice.call(document.querySelectorAll(sel));
  var vis = all.find(function (b) { return b.offsetParent !== null; });
  if (vis) return vis;
  var pooled = all.find(function (b) { return b.closest && b.closest('.rr-act-pool[data-rr-pool]'); });
  if (!pooled) return null;
  var pool = pooled.closest('.rr-act-pool');
  var wrap = pool.closest('.rr-detail-actions');
  var t = wrap && wrap.querySelector('.rr-act-toggle[data-rr-menu="' + pool.getAttribute('data-rr-pool') + '"]');
  if (!t) return null;
  t.click();
  return pooled.offsetParent !== null ? pooled : null;
};`;
async function reveal(pg, sel) {
  await pg.evaluate(IN_PAGE);
  return pg.evaluate(s => !!window.revealItemButton(s), sel);
}
module.exports = { IN_PAGE, reveal };
