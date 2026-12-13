#!/usr/bin/env node
// tools/stamps.js — the ONE command for the version bump and the file stamps.
// appfiles (2026-12-12). Each file index.html loads is stamped with its own
// fingerprint, so a release only makes phones download the files it changed.
// The logic lives in tests/lib/stamps-lib.js (shared with the trio check).
//
//   node tools/stamps.js                      re-stamp from the bytes (a building chat, before testing)
//   node tools/stamps.js --version v0.9.N     the shipping chat's bump: version.js, CACHE_NAME, every stamp
//   node tools/stamps.js --check              say what is wrong; exit 1 if anything is
//   node tools/stamps.js --strip-patch IN OUT drop stamp-only line changes from a hand-over patch
'use strict';
const fs = require('fs');
const path = require('path');
const S = require('../tests/lib/stamps-lib');

const APP = path.join(__dirname, '..', 'app');
const a = process.argv.slice(2);
try {
  if (a[0] === '--check') {
    const p = S.problems(APP, { cfg: fs.readFileSync(path.join(APP, 'config.js'), 'utf8') });
    if (p.length) { p.forEach(x => console.log('  ✗ ' + x)); console.log('stamps: ' + p.length + ' problem(s).'); process.exit(1); }
    console.log('stamps: all agree with the bytes.');
  } else if (a[0] === '--strip-patch') {
    if (!a[1] || !a[2]) throw new Error('usage: --strip-patch IN OUT');
    const before = fs.readFileSync(a[1], 'utf8');
    const after = S.stripPatch(before);
    fs.writeFileSync(a[2], after);
    console.log('strip-patch: ' + before.length + ' → ' + after.length + ' bytes → ' + a[2]);
  } else if (!a.length || a[0] === '--version') {
    if (a[0] === '--version' && !a[1]) throw new Error('usage: --version v0.9.N');
    const r = S.write(APP, a[0] === '--version' ? a[1] : null);
    console.log('stamps: ' + r.version + ' · ' + r.files + ' files · ' + r.changed.length + ' stamp(s) changed'
      + (r.changed.length ? ': ' + r.changed.join(', ') : ''));
    const p = S.problems(APP, { cfg: fs.readFileSync(path.join(APP, 'config.js'), 'utf8') });
    if (p.length) { p.forEach(x => console.log('  ✗ ' + x)); process.exit(1); }
  } else {
    throw new Error('unknown option ' + a[0]);
  }
} catch (e) { console.error('stamps: ' + e.message); process.exit(1); }
