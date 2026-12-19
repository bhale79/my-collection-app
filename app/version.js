// version.js — THE app version, alone in its own small file.
// appfiles (2026-12-12, [stated] Brad "Yes" to PLAN_2026-12-12_PHONE_SPEED.md):
// it used to be the first line of config.js, so that 580 KB file changed in
// every release and every phone downloaded all of it again — and the update
// checks downloaded it again just to read this one line. Loaded first, before
// config.js. Written by tools/stamps.js --version; never typed anywhere else.
const APP_VERSION = 'v0.9.2230';
