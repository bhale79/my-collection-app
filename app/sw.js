// The Rail Roster — Service Worker
// Caches app shell + CSS + JS for fast loads.
// Uses stale-while-revalidate: serves cached files instantly,
// fetches fresh copies in the background for next load.
// NEVER caches Google API, OAuth, or Sheets calls.

const CACHE_NAME = 'mca-v2247';

// ── v0.9.1214: the version stamp has to survive as far as the cache ──
// Brad, on v1213: "im reset twice and it still looks the same." He was
// right, and this file was the reason.
//
// Every app file is requested as "thing.js?v=1213". This worker used to
// STRIP that query before looking in the cache, so a worker still holding
// last deploy's files answered a request for v1213 with a copy of v1212 —
// the version stamp thrown away at the exact moment it matters. Worse, a
// browser only re-checks sw.js every ten minutes, so an OLD worker kept
// doing that long after the deploy landed. The page reported the new
// version (config.js happened to have been revalidated) while the rest of
// the app was a deploy behind. That is every "his browser cached hard"
// incident of 2026-07-30/31, in one line of code.
//
// A stamped URL is unique by construction: it can never be stale, so it is
// cached UNDER that URL and a mismatched worker simply misses and goes to the
// network.
//
// ── appfiles (2026-12-12, [stated] Brad "Yes" to PLAN_2026-12-12_PHONE_SPEED.md) ──
// Until v0.9.2222 every stamp WAS the version number, so a release changed all
// 104 of them. A phone opening the app after a release asked for 104 new
// addresses and downloaded all ~10 MB again (27 s at phone speed, timed), and
// this worker then downloaded the same ~10 MB a SECOND time to precache it —
// even when one file had changed. Now each file's stamp is its own fingerprint
// (the first 12 characters of the sha256 of its bytes): a file that did not
// change keeps its address, and both the page and this worker keep the copy
// they already hold. version.js alone carries the version number as its stamp
// (the version IS its content).
//
// STAMPS below is written by tools/stamps.js — NEVER by hand, never by a test.
// The trio check (tests/lib/version-trio.js), ship.py and the receipt all
// check every stamp against the real bytes, so a stale stamp cannot ship.
// ── STAMPS — written by tools/stamps.js, never by hand ──
const STAMPS = {
  './app.css': '23e4ee8732f1',
  './tutorial.css': 'e46880ed2cf9',
  './vault-styles.css': 'cf135982fc61',
  './version.js': '2237',
  './config.js': '4231d3cacd8b',
  './store-links.js': 'f440841321ad',
  './cott-anchors.js': '4f5139ad71e2',
  './type-groups.js': 'fb5684d7a356',
  './back-stack.js': 'c8670e54c989',
  './road-typeahead.js': '2173ca8d0dd9',
  './a11y-config.js': '8a0411d39944',
  './a11y.js': '420742bacd28',
  './wizard-utils.js': '964490edd514',
  './app.js': 'cbff6137eb8c',
  './collections.js': '5909caa57010',
  './write-outbox.js': '74b4a5886114',
  './sheets.js': '9de80d730369',
  './drive.js': 'f04eee9639ee',
  './backup.js': '5204d11c2a58',
  './table-columns.js': '4349e09d1b6a',
  './browse.js': 'a030e09cc90a',
  './service-manual.js': '276413395402',
  './dashboard.js': '62643fb0a7a3',
  './sheet-builder.js': 'c9b707633409',
  './wizard-pdlookup.js': '278032c12c37',
  './wizard-suggestions.js': 'e03271a7da93',
  './wizard-steps.js': '7e0259f819c7',
  './wizard.js': '54a149e867d2',
  './wizard-photos.js': 'f22bc661b450',
  './photo-crop.js': '5e441f0abe87',
  './variation-picker.js': '84d1ef742fd9',
  './wizard-pickers.js': '7c4f3065cf31',
  './wizard-handlers.js': 'd4608932e9f9',
  './wizard-quickentry.js': 'd1d944d36219',
  './wizard-save.js': '2d88cb4cf958',
  './app-misc.js': '4f915edbe47d',
  './app-auth.js': 'c586ecb9e046',
  './app-setup.js': 'f265c8886201',
  './app-data.js': '740d61c90abe',
  './app-pages.js': '5b57e59f5b96',
  './app-collection.js': '3117e5b82b47',
  './command-ids.js': 'e0f8ce6201c6',
  './barcode.js': 'c83ee3397649',
  './tutorial.js': 'ca49b302b79d',
  './tutorial-gifs-config.js': 'a797e240d738',
  './migration-config.js': 'f673d49c5e03',
  './migration-ui.js': '31671f4fc961',
  './onboarding-config.js': 'f4d8c808a0b7',
  './gmail-help.js': 'bcfdafd3ec36',
  './onboarding.js': 'f7192bc21931',
  './vault.js': 'daf6ee4431fc',
  './research.js': '9799a8a568b8',
  './ai-id.js': '6017e0708fd6',
  './era-badges-config.js': '9902ddd338c1',
  './era-badges.js': 'ec0731ff7e56',
  './catalog-display-config.js': '391405d47155',
  './non-item-detail-config.js': '224825568e4f',
  './item-search-filters-config.js': '68e331691433',
  './insurance-config.js': '0047010ea66b',
  './reports.js': 'aa319cfabac8',
  './report-export.js': '14dd0a57047b',
  './report-library.js': 'e9d9c0b2d43e',
  './prefs.js': '8607308f8a7c',
  './import-core.js': '7dc1665f2b8b',
  './import-ui.js': '4f77ac27bdf6',
  './appearance.js': 'cd78ba77ef3f',
  './logo-cards.js': 'cde83b79e6a8',
  './look-sync.js': '1f13603041d3',
  './detail-nav.js': 'c1c91b5da9e7',
  './tools.js': '830d09dd62ed',
  './contacts.js': '6bebf17b0314',
  './collections-ui.js': '21b609d17c55',
  './collections-move.js': '8f7a185852c5',
  './collections-archive.js': '722a676f51e6',
  './collections-handover.js': '1b40fe4ecd7c',
  './collections-all.js': '273019963acc',
  './collections-invoice.js': 'dd984199d581',
  './capture.js': '95c5790f4a75',
  './drive-picker.js': '7d3712479762',
  './staff.js': '4724af8541d1',
  './share.js': 'c8dc52cfc33d',
  './bulk-tag.js': '666274475318',
  './swap-once.js': 'e2e865bd63e2',
  './scan-shelve.js': 'c8c69b8b1c5d',
  './sell.js': 'c28dbde549e1',
  './gift-list.js': '9e37a340fb1a',
  './help-photo-id.js': '65f02af565c5',
  './photo-inbox.js': '0426ef924190',
  './photo-inbox-reader.js': 'f2849a868e2f',
  './photo-inbox-review.js': 'f97c3e331c9b',
  './photo-inbox-tools.js': 'f4479412fd72',
  './photo-inbox-grid.js': '3cdbf4af2d9d',
  './photo-inbox-identify.js': '9609a16768c4',
  './photo-inbox-offline.js': '2c1d2fe196d0',
  './collections-inbox.js': '87821baa40d3',
  './dispatch-board.js': '7e9a784988fd',
  './kw-book.js': '8785916ea4c8',
  './yardmaster.js': '8e52121705c4',
  './trainz-diagrams-config.js': '53e35770425c',
  './marklin-parts-config.js': 'dd6974c31db3',
  './atlas-diagrams-config.js': '570b45ee5bc3',
  './maintenance.js': '2b29afe6a57a',
  './stock-photos.js': '08f458afe0f3',
  './help-guides.js': '0acc8af9ac8e',
  './error-report.js': 'dad4b9ddd4f4',
};
// ── end STAMPS ──

// The page's address for a file, as a key into STAMPS: './app.js'. Requests
// arrive absolute (https://therailroster.com/app/app.js?v=…); this worker's
// folder is the scope, so the key is the path below it.
function _keyOf(url) {
  try {
    const u = new URL(url, self.location.href);
    const base = new URL('./', self.location.href);
    if (u.origin !== base.origin || u.pathname.indexOf(base.pathname) !== 0) return null;
    return './' + u.pathname.slice(base.pathname.length);
  } catch (e) { return null; }
}
// A precache entry is stamped exactly as index.html asks for it — from STAMPS.
// A file with no stamp (the page, the manifest, the icons, the self-hosted QR
// maker that scan-shelve.js asks for bare) is cached bare, under the address
// it is really requested by. Before appfiles the QR maker was precached as
// "?v=NNNN" and asked for bare, so a fresh install had no offline copy of it.
function _stamped(url) {
  return Object.prototype.hasOwnProperty.call(STAMPS, url) ? (url + '?v=' + STAMPS[url]) : url;
}
// Copied from the old saved set on install instead of downloaded again:
// every stamped file (same stamp = same bytes), the self-hosted libraries in
// vendor/ (their version is in their file NAME, so the bytes never change under
// one name), and the pictures (bare, but the fetch handler below refreshes them
// in the background on use, as before). The page and the manifest are always
// fetched fresh.
function _copyable(url) {
  return url.indexOf('?v=') > 0 || url.indexOf('./vendor/') === 0 || /\.(png|jpe?g|gif|svg|webp)$/i.test(url);
}

// ── appfiles review (2026-12-12): a stamp is a promise about the BYTES ──
// Under the old one-version stamps a wrong copy died with its release. A
// fingerprint stamp lives until that file changes again, and install copies
// it forward — so a wrong copy filed under one (a release that forgot to
// upload a changed file, or a deploy landing between a page load and a
// script request) would stick. So nothing is SAVED under a fingerprint stamp
// unless its bytes really are that fingerprint (sha256, first 12 hex). A
// mismatch is still handed to the page — exactly as before — just never
// kept. version.js's stamp is the version number, not a fingerprint, and the
// bare files have none: those are saved as before.
function _stampFor(key) {
  try {
    const url = (key && key.url) || String(key);
    const v = new URL(url, self.location.href).searchParams.get('v');
    const k = _keyOf(url);
    return (v && k && STAMPS[k] === v && /^[0-9a-f]{12}$/.test(v)) ? v : null;
  } catch (e) { return null; }
}
function _bytesMatch(resp, stamp) {
  if (!stamp) return Promise.resolve(true);
  try {
    return resp.clone().arrayBuffer()
      .then(b => crypto.subtle.digest('SHA-256', b))
      .then(d => Array.from(new Uint8Array(d)).slice(0, 6)
        .map(x => ('0' + x.toString(16)).slice(-2)).join('') === stamp)
      .catch(() => false);
  } catch (e) { return Promise.resolve(false); }
}
function _putChecked(cache, key, resp) {
  const stamp = _stampFor(key);
  return _bytesMatch(resp, stamp).then(same => {
    if (same) return cache.put(key, resp);
    console.warn('[sw] not saved — its bytes are not its stamp:', (key && key.url) || key);
    return null;
  });
}

const SHELL_FILES = [
  './index.html',
  './manifest.json',
  './version.js',   // appfiles 2026-12-12: THE version, alone (was config.js's first line)
  './config.js',
  './store-links.js',   // v0.9.2038 (folded from the Trainz chat's v0.9.2039): the last stop for every outgoing link
  './non-item-detail-config.js',
  './back-stack.js',
  './road-typeahead.js',
  './app.css',
  './tutorial.css',
  './vault-styles.css',
  './app.js',
  './wizard-utils.js',
  './collections.js',
  './collections-ui.js',
  './collections-move.js',
  './collections-archive.js',
  './collections-handover.js',
  './collections-all.js',
  './collections-invoice.js',
  './capture.js',
  './drive-picker.js',
  './staff.js',
  './collections-inbox.js',
  './write-outbox.js',
  './sheets.js',
  './drive.js',
  './table-columns.js',   // v0.9.1864: the ONE column editor (My Collection + For Sale)
  './browse.js',
  './command-ids.js',   // 2026-10-31: Command IDs (TMCC / Legacy, DCS, DCC)
  './service-manual.js',   // v0.9.2005: the Service Manual checklist
  // Session 85 (v0.9.1577): three scripts index.html loads that were never
  // precached — the offline app silently lacked the importer (v1469-era
  // import-core/import-ui) and the help guides (v1539). The revived
  // photo-inbox-tests precache guard now diffs this list against
  // index.html, so the next forgotten script fails a test instead of
  // failing offline.
  './import-core.js',
  './import-ui.js',
  './help-guides.js',
  './type-groups.js',
  './dashboard.js',
  './wizard-steps.js',
  './wizard.js',
  './wizard-photos.js',
  './wizard-pickers.js',
  './wizard-handlers.js',
  './wizard-quickentry.js',
  './wizard-save.js',
  './app-misc.js',
  // v0.9.1416: error-report.js shipped in v0.9.1413 but never reached this
  // list, so the one file whose whole job is "tell us when something broke"
  // was the one file the service worker did not hold. Offline, or on a stale
  // cache, Report a problem was the button that wasn't there.
  './error-report.js',
  './app-auth.js',
  './app-setup.js',
  './app-data.js',
  './app-pages.js',
  './app-collection.js',
  './wizard-pdlookup.js',
  './wizard-suggestions.js',
  './tutorial.js',
  './tutorial-gifs-config.js',
  './migration-config.js',
  './migration-ui.js',
  './onboarding-config.js',
  './gmail-help.js',
  './onboarding.js',
  './a11y-config.js',
  './a11y.js',
  './vault.js',
  './research.js',
  './era-badges-config.js',
  './era-badges.js',
  './catalog-display-config.js',
  './item-search-filters-config.js',
  './insurance-config.js',
  './reports.js',
  './prefs.js',
  './tools.js',
  './share.js',
  './bulk-tag.js',
  './swap-once.js',   // swaponce 2026-11-30 — one-time; remove with the file
  './scan-shelve.js',
  './vendor/qrcode-generator-2.0.4.js',   // v0.9.2023: the QR maker for printed labels (self-hosted, MIT)
  './sheet-builder.js',
  './sell.js',
  './gift-list.js',   // the gift wish list (owner-only beta)
  './backup.js',
  './barcode.js',
  './photo-crop.js',
  './variation-picker.js',
  './report-export.js',
  './report-library.js',
  './contacts.js',
  './cott-anchors.js',
  './ai-id.js',
  './photo-inbox.js',
  './photo-inbox-reader.js',   // split step 3: the Photo Inbox's on-device number reader
  './photo-inbox-review.js',   // split step 4: the Photo Inbox's review card
  './photo-inbox-tools.js',    // split step 5: the Photo Inbox's tools
  './photo-inbox-grid.js',     // split step 6: the Photo Inbox's grid
  './photo-inbox-identify.js', // split step 7: the Photo Inbox's identify run, Google Photos, badges, Dashboard card, Quick Capture
  './photo-inbox-offline.js',  // split step 8: the Photo Inbox's offline staging, show-mode filing, upload
  // v0.9.1211: three files that were being fetched from the network on every
  // cold start because nothing checked this list against index.html. §178
  // does now — a script tag without a precache line is an app that opens
  // half-built when the signal drops.
  './detail-nav.js',
  './appearance.js',
  './logo-cards.js',
  './look-sync.js',
  // v0.9.1181: the help panel — copy plus its six example photos. Offline, a
  // help button that opens an empty sheet with broken images teaches the
  // opposite of what it says.
  './help-photo-id.js',
  './help-img/item.jpg',
  './help-img/box.jpg',
  './help-img/mkt.jpg',
  './help-img/chessie.jpg',
  './help-img/unmarked.jpg',
  './help-img/strongman.jpg',
  // v0.9.1871: the tour's three sample photos (config.js RR_TOUR_SAMPLES) — the
  // tour must show them offline as well as on.
  './img/sample-2343.jpg',
  './img/sample-6464-1.jpg',
  './img/sample-6457.jpg',
  './dispatch-board.js',
  './kw-book.js',   // v0.9.2231 (kwbook): KW numbers from the book — kept for offline, and copied (not downloaded again) at each release
  './yardmaster.js',   // v0.9.1580: the owner-only Office (the S85 precache lesson)
  './maintenance.js',   // v0.9.1672: Maintenance panel (owner-only preview, Session 90)
  './stock-photos.js',   // v0.9.1682: stock photos by link (owner + beta, Session 90)
  './trainz-diagrams-config.js',   // v0.9.1646: Trainz diagram index
  './marklin-parts-config.js',     // v0.9.1690: Maerklin diagram + parts index
  './atlas-diagrams-config.js',    // v0.9.1802: Atlas diagrams + matcher (Maintenance + parts lookup)
  './img/dispatch-board-192.png',
  './img/dispatch-board-512.png',
  './img/dispatch-board-64.png',
  './conductor.png',
  './conductor-list.png',
  './door-multi.png',
  './door-single.png',
  './img/conductor-header.png',
  './img/conductor-pointing.png',
  './img/conductor-pointing-left.png',
  './img/conductor-lantern.gif',
  './img/conductor-lantern-lg.gif',
  './img/icon_engine.png',
  './img/icon_tender.png',
  './img/icon_a_powered.jpg',
  './img/icon_a_dummy.png',
  './img/icon_b_unit.png',
  './img/icon_freight.png',
  './icon-192.png',
  './icon-512.png',
  './icon-192-maskable.png',   // v0.9.1837: the badge — Android's own icon shapes (manifest purpose maskable)
  './icon-512-maskable.png',
  './apple-touch-icon.png',    // v0.9.1837: the iPhone home screen (was base64 inside index.html)
  './favicon-32.png'           // v0.9.1837: the tab (was base64 inside index.html)
  // v0.9.1289: two third-party URLs used to sit here — the Google Fonts CSS and
  // the jspdf script on cdnjs. Both were downloaded and stored on every install,
  // and neither could ever be read back: the fetch handler below returns early
  // for googleapis.com and for cdnjs.cloudflare.com, so those requests never
  // reach the cache at all. They were also the two most likely entries to fail,
  // because they are the only ones that need the network to be up and a third
  // party to be answering — and a failure printed "offline may be incomplete"
  // about files that had nothing to do with being offline. Removed: the install
  // is smaller and faster, and the warning now only fires about our own files.
];

// Install: pre-cache app shell
self.addEventListener('install', event => {
  // v0.9.1043b: addAll() is all-or-nothing — one flaky file out of ~70 meant
  // NOTHING was cached, and the empty catch hid it, so a device that hit a
  // single blip during install silently had no offline support at all and
  // nothing anywhere said so. Files are now cached individually: one bad fetch
  // costs that one file, not the whole shell, and whatever failed is named in
  // the console.
  // appfiles (2026-12-12): a file whose stamped address is already in an older
  // saved set is COPIED from it, not downloaded again — same stamp, same bytes
  // (see STAMPS). Only changed files touch the network. caches.match looks in
  // every saved set this site has; the old one is still there until activate.
  // A copy that fails for any reason falls back to the download, as before.
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache =>
      Promise.all(SHELL_FILES.map(_stamped).map(url => {
        // appfiles review: the page and the manifest skip the browser's own
        // cache (cache:'reload' — GitHub Pages says max-age=600, so a plain
        // fetch could precache the PREVIOUS index.html); every download and
        // every copy is checked against its stamp before it is saved.
        const fresh = () => fetch(new Request(url, _copyable(url) ? {} : { cache: 'reload' }))
          .then(resp => {
            if (!resp || !resp.ok) throw new Error('HTTP ' + (resp && resp.status));
            return _putChecked(cache, url, resp).then(saved => saved === null ? url : null);
          })
          .catch(err => {
            console.warn('[sw] precache miss:', url, err && err.message);
            return url;   // resolve, so one miss can't sink the rest
          });
        if (!_copyable(url)) return fresh();
        return caches.match(url)
          .then(hit => (hit && hit.ok)
            ? _bytesMatch(hit, _stampFor(url)).then(same => same ? cache.put(url, hit).then(() => null) : fresh())
            : fresh())
          .catch(fresh);
      })).then(results => {
        const missed = results.filter(Boolean);
        if (missed.length) {
          console.warn('[sw] ' + missed.length + ' of ' + SHELL_FILES.length
            + ' shell files did not cache — offline may be incomplete:', missed);
        }
      })
    ).catch(err => console.error('[sw] precache failed outright:', err))
  );
  // ── v0.9.1758 (Brad, S99: "i hit update now... i get a blank screen, then
  // i have to reset it again, and it works fine") ────────────────────────
  // skipWaiting() used to be called right here, so a new worker took over the
  // INSTANT it was ready — including in the middle of a page load. That is
  // exactly what Update now produced: the page reloaded, the OLD worker began
  // handing over the ~60 stamped scripts, and partway through this worker
  // finished installing, activated, and replaced it. Every request the old
  // worker still had in flight died with it, so the app booted half-built —
  // the blank screen. A second reload found this worker settled and worked.
  //
  // A waiting worker is now OFFERED, never forced: index.html shows Brad's
  // card and only then posts SKIP_WAITING (see the message handler at the
  // bottom of this file), at a moment when nothing is loading. A worker with
  // no existing controller — a first install — still activates at once, by
  // the spec, with no skipWaiting needed. A closed app updates on next open,
  // as it always did.
});

// Activate: clean up old caches
// appfiles review (2026-12-12): activate deletes OLDER saved sets only. When
// Update now hands release N over while N+1 is still installing, deleting
// "every set that is not mine" also deleted N+1's half-built set, and N+1
// later took over with nothing saved. A set with no release number in its
// name is an older kind and goes, as before.
function _cacheNum(k) { const m = /^mca-v(\d+)$/.exec(k); return m ? parseInt(m[1], 10) : -1; }
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME && _cacheNum(k) < _cacheNum(CACHE_NAME)).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Fetch handler
self.addEventListener('fetch', event => {
  const url = event.request.url;

  // NEVER intercept Google API, OAuth, Drive, or Sheets calls
  if (
    url.includes('googleapis.com') ||
    url.includes('accounts.google.com') ||
    url.includes('drive.google.com') ||
    url.includes('sheets.google.com') ||
    url.includes('googleusercontent.com') ||   // v0.9.885: photo bytes — never cache
    url.includes('cdnjs.cloudflare.com') ||
    url.includes('jsdelivr.net') ||
    url.includes('unpkg.com') ||                    // OCR engine (Tesseract.js) assets
    url.includes('tessdata.projectnaptha.com')      // OCR language data
  ) {
    return; // let browser handle normally
  }

  // ── v0.9.1271 (audit 2026-08-02 round 2, finding R12) ──────────────────
  // config.js runs a self-check 8s after load: it fetches config.js and
  // sw.js from the network and compares APP_VERSION against CACHE_NAME, so
  // a deploy that bumped one and forgot the other is caught. It asks with
  // { cache: 'no-store' } — but no-store only switches off the browser's
  // HTTP cache. THIS worker sits in front of that, and stale-while-
  // revalidate answered from Cache Storage, so the check was reading the
  // copies it filed on the previous load. That makes it exactly one deploy
  // behind: in the ordinary case it announces an "update" that is already
  // running, and on the first load after a REAL mismatch it compares last
  // load's two numbers with each other, finds them agreeing, and says
  // nothing — blind at the one moment it exists for.
  //
  // A ?v= stamp would collide with the precache (which is stamped, see
  // _stamped) and a Date.now() buster would grow Cache Storage without
  // bound, because cache.put below files every same-origin GET that
  // succeeds. So the check tags its requests, and they are skipped here.
  // Skipped means never served from cache and never put INTO it — the
  // request reaches the network, and no-store finally means what it says.
  //
  // §221 pairs this line with the URLs config.js actually asks for: it
  // feeds the real self-check URLs to this real handler and fails if any
  // of them is intercepted. Change the tag in one file and the other is
  // not left to be noticed later.
  if (url.includes('rr_selfcheck=1')) return;

  // 2026-11-03: the Trainz diagram list the Monday crawl publishes is never
  // cached here either. maintenance.js keeps its own last good copy (checked
  // before it is used), and a copy filed here would answer the next open with
  // last week's list — hiding a new week's pages, or an undo, behind it.
  if (url.includes('/harvests/trainz-diagrams-live.json')) return;

  // v0.9.1987: the Help Center's videos (app/videos/) are never cached. They
  // are large (5–18 MB each), a phone may never watch one, and the browser
  // asks for them in pieces (Range requests, answered 206) which Cache Storage
  // refuses to store anyway. The browser streams them straight from the site.
  if (url.includes('/videos/')) return;

  // 2026-11-16 (helpmanual): the step-by-step manuals (app/manual/, PDFs of
  // several MB) are never cached either — same reasons as the videos: large,
  // often never opened, and a kept copy would hide a new edition.
  if (url.includes('/manual/')) return;

  // 2026-11-05 (gift list Stage 2): a STORE's product data (/products/<page>.js
  // on another website, read by rrStoreProduct) is never cached — a kept copy
  // would show last week's price or "in stock" for something already sold.
  try {
    const _u = new URL(url);
    if (_u.origin !== self.location.origin && /\/products\/[^/]+\.js$/i.test(_u.pathname)) return;
  } catch (e) { /* not a URL — carry on */ }

  // Only GET requests can be cached; let anything else pass through.
  if (event.request.method !== 'GET') return;

  // v0.9.875 stripped the ?v= here so the precache and the page shared one
  // key. It solved a double-download and created a far worse problem: a
  // stale worker could answer a request for a NEW file with an OLD one.
  // v0.9.1214 keeps the key exactly as asked. The precache is stamped to
  // match (see _stamped above), so the double-download stays solved, and a
  // request the cache has never seen now correctly goes to the network.
  const cacheKey = event.request;

  // ── v0.9.1275 (R17): don't write the next release into a doomed cache ──
  // During a deploy, THIS (old) worker is still the one answering fetches
  // while the new worker installs. Every new ?v= file misses the cache, goes
  // to the network — correct — and was then cache.put INTO this worker's
  // cache, which the new worker deletes minutes later on activate. Measured:
  // 9.54MB grew to 23MB before settling at 6.22MB, ~6.5MB of pointless
  // writes per deploy — and on a phone near its storage quota, those writes
  // are what make the NEW worker's precache fail. A ?v= stamp that is not
  // this worker's own belongs to a different deploy; serve it from the
  // network as always, just skip the burial-plot write. Unstamped files are
  // unaffected. appfiles (2026-12-12): "this worker's own" is now per file —
  // the stamp STAMPS holds for that address — not one version for all.
  const _reqV = (function () {
    try { return new URL(url).searchParams.get('v'); } catch (e) { return null; }
  })();
  const _myV = (function () {
    const k = _keyOf(url);
    return (k && Object.prototype.hasOwnProperty.call(STAMPS, k)) ? STAMPS[k] : null;
  })();
  const _foreignV = !!(_reqV !== null && _reqV !== _myV);
  const isNav = event.request.mode === 'navigate' ||
                (event.request.destination === 'document');

  // v0.9.1262 (audit 2026-08-02 round 2, finding R1): a navigation has to ask
  // the SERVER, and plain `fetch(event.request)` does not. A re-fetch inside a
  // worker inherits the original request's cache MODE, and a navigation's mode
  // is "default" — which permits the browser's own HTTP cache to answer it
  // without a round trip. v0.9.1259's network-first navigation was verified
  // against a local server that sends no cache headers, so this was invisible.
  // GitHub Pages sends `cache-control: max-age=600`. Measured on the real
  // host: Refresh and in-page reload got fresh code, but a typed URL, a
  // bookmark, a home-screen launch, and the landing page's hop into /app/ were
  // all answered from disk — the server logged three requests and none of them
  // was for /app/. The stale index.html then re-registered the OLD sw.js, so
  // the update did not arrive late; it never began. This is the live cause of
  // "I reset twice and it still looks the same."
  //
  // `cache: 'reload'` is the only thing that bypasses the HTTP cache, and it
  // writes the fresh copy back through it as well.
  //
  // It is deliberately NOT applied to the other files. Those are ?v=-stamped,
  // so a stamp the cache has never seen already goes to the network on its
  // own, and forcing a reload on all of them would undo stale-while-revalidate
  // for the entire shell — every file re-downloaded on every load.
  const netOpts = isNav ? { cache: 'reload' } : undefined;

  // Stale-while-revalidate for app shell files:
  // 1. Serve from cache immediately (fast)
  // 2. Fetch fresh copy in background
  // 3. Update cache so next load gets the latest
  // ── v0.9.1336 (with Brad watching): a versioned address cannot change ──
  // Every own-version ?v= file that is already in the cache used to be
  // re-downloaded in the background on every open "to be safe" — 4.34MB of
  // radio (~35s at 1Mbps) buying nothing, because thing.js?v=1335 is
  // immutable by construction: a new deploy asks for a NEW address. Serve it
  // and stay off the network. Navigations (network-first, v1259/1262) and
  // unstamped files (manifest, icons — genuinely mutable) keep the
  // stale-while-revalidate refresh exactly as before. §210 pins both halves.
  const _ownStamped = !!(_reqV !== null && _myV !== null && _reqV === _myV);

  event.respondWith(
    caches.open(CACHE_NAME).then(cache =>
      cache.match(cacheKey).then(cached => {
        if (cached && _ownStamped && !isNav) return cached;   // immutable hit — no radio
        const networkFetch = fetch(event.request, netOpts).then(response => {
          if (response && response.ok && !_foreignV) {   // R17: see above
            _putChecked(cache, cacheKey, response.clone());   // appfiles review: only bytes that ARE their stamp
          }
          return response;
        });

        // v0.9.1259 (audit 2026-08-02, finding 6): a NAVIGATION goes to the
        // network first. Every other file is safe to serve stale and refresh
        // behind — but index.html is the file that declares which version of
        // everything else to load, so serving it stale serves the whole of
        // last deploy's app, coherently, with nothing on screen admitting it.
        // Offline behaviour is unchanged: when the network fails, the
        // precached shell still answers, so the app opens with no signal.
        if (isNav) {
          return networkFetch
            .then(response => (response && response.ok)
              ? response
              : (cached || cache.match('./index.html').then(shell => shell || response)))
            .catch(() => cached ||
              cache.match('./index.html').then(shell => shell || Response.error()));
        }

        if (cached) {
          networkFetch.catch(() => {});   // refresh behind; a failure here is fine
          return cached;
        }
        // v0.9.1275 (R20, named not fixed): if the connection dies MID-deploy
        // — new index.html delivered, its freshly-stamped scripts not yet —
        // `cached` is undefined for those never-seen keys and this returns a
        // network error, so the app fails to boot until the connection is
        // back. The window is seconds wide and the alternative (answering a
        // new stamp with an old file) is the exact bug v0.9.1214 dug out.
        // Failing loudly is the right trade; this comment exists so the next
        // reader knows it was chosen, not overlooked.
        return networkFetch.catch(() => cached || Response.error());
      })
    )
  );
});

// Listen for SKIP_WAITING message from page so a new SW can activate
// immediately on deploy instead of waiting for tabs to close.
// v0.9.1758: this is now the ONLY way a waiting worker takes over — the page
// asks for it when the user presses Update now (or at 3 AM for Tonight), with
// nothing loading. Install no longer calls skipWaiting itself; see above.
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
