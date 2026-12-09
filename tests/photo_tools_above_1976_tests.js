// photo_tools_above_1976_tests.js — RETIRED 2026-12-08 (v0.9.2216 train, itempagetidy).
//
// v0.9.1976 put three worded photo buttons in a row above the picture. The item
// page tidy (Brad 2026-12-08: "too many buttons and it has become a cluster")
// replaced that row with a small ✂ and ⋯ on the picture's top-right corner.
// Those are checked by tests/photo_tools_corner_tests.js, which also plants the
// old v0.9.1976 row and proves it goes red.
//
// Why this file is still here: the shipping route (api_commit_many.py) can add
// and change files in the repo but cannot delete one. [stated] Brad 2026-12-08
// 20:09 CT "Yes" to a "retired" placeholder in its place. Delete it by hand in a
// future release only if the shipping route learns to delete files.
'use strict';
const fs = require('fs'), path = require('path');
const corner = path.join(__dirname, 'photo_tools_corner_tests.js');
if (!fs.existsSync(corner)) {
  console.log('FAIL  retired: its replacement tests/photo_tools_corner_tests.js is missing');
  console.log('FAILED  —  0 passed, 1 failed');
  process.exit(1);
}
console.log('PASS  retired: replaced by photo_tools_corner_tests.js (which is present)');
console.log('ALL PASS  —  1 passed, 0 failed');
