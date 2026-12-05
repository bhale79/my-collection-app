#!/usr/bin/env node
// ═════════════════════════════════════════════════════════════════════════════
// vehicle_type_tests.js — 2026-12-05 (vehicletype): a road vehicle is its own type
//
// [stated] Brad 2026-12-05 13:37 CT "Yes" (plan a Vehicle type) → 14:30 CT "Yes and emergency
// ship it". Customer Bob (bobbers800): his die-cast trucks sat under Accessory beside his
// buildings, a Sub Type of "Vehicle" changed nothing, and there was no Vehicle type to pick.
// Master Version 3.46 typed 5,533 catalog vehicles "Vehicle" (MASTER_EDIT_2026-12-05_
// VEHICLE_SWEEP.md); before this release the app read that word as Accessory.
//
// A · the bucket list: Vehicle is a bucket (label "Vehicle", last by label, NOT on the
//     track); it rolls up with Accessories on the Dashboard; the hand-entry Type list
//     offers it; the parts-diagram matcher treats it as it treated an accessory.
// B · REAL master rows through the REAL getTypeBucket: "Vehicle" (Menards O), "Vehicles" and
//     "Tractor and Trailer" (Lionel MPC-Modern) → Vehicle. PLANTED-in-the-catalog offenders
//     stay where they were: "Trucks" = Lionel's Scale Timken / Bettendorf Sprung Trucks (wheel
//     sets), "Truck" = Thomas's Troublesome Truck, "Inspection Vehicle" = a rail motorized unit,
//     "Die-cast Toy" = Lionel's Big Rugged Trains engines.
// C · the word readers (config.js RR_TYPE_WORDS for the Office, import-core.js for the
//     spreadsheet import) read clear vehicle phrases as Vehicle and NEVER the bare word
//     "truck": MTH 20-89023 "… Two Truck Pack", "Die-Cast Sprung Trucks", an "Automobile
//     Showroom Building Kit", a flatcar carrying a tow truck, a truck mirror, a bus station.
// D · ONE vehicle pattern: import-core's copy is byte-for-byte config's; the Add-from-a-link
//     reader takes its source from config's; the photo reader asks config's.
// E · PLANTED: each source-scanning / behaviour check is run against a broken copy and must go red.
// ═════════════════════════════════════════════════════════════════════════════
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const APP = path.join(__dirname, '..', 'app');
const src = (f) => fs.readFileSync(path.join(APP, f), 'utf8');
const TG = src('type-groups.js'), CFG = src('config.js'), IMP = src('import-core.js'), WP = src('wizard-photos.js'), MNT = src('maintenance.js');

let pass = 0, fail = 0;
function T(n, cond, detail) {
  console.log((cond ? 'PASS' : 'FAIL') + '  ' + n + (cond ? '' : '  -> ' + (detail === undefined ? '' : JSON.stringify(detail))));
  cond ? pass++ : fail++;
}
function section(t) { console.log('\n== ' + t + ' =='); }
function liftTG(s) { const w = {}; new Function('window', s)(w); return w; }
function liftCfgReader(s) {
  const a = s.indexOf('const RR_TYPE_WORDS'), b = s.indexOf('\n}\n', s.indexOf('function rrTypeFromDescription')) + 3;
  const k = {}; vm.runInNewContext(s.slice(a, b) + ';this.t = rrTypeFromDescription; this.words = RR_TYPE_WORDS;', k);
  return k;
}
function liftImp(s) { const sb = { window: {}, console }; sb.window.window = sb.window; vm.runInNewContext(s, sb); return sb.window.rrImpTypeFromText || sb.rrImpTypeFromText; }
function arrayLit(s, startMarker) {   // the [ ... ] literal that starts at startMarker, brackets balanced
  const a = s.indexOf(startMarker); if (a < 0) return null;
  const open = s.indexOf('[', a); let depth = 0;
  for (let i = open; i < s.length; i++) { if (s[i] === '[') depth++; else if (s[i] === ']') { depth--; if (depth === 0) return s.slice(open, i + 1); } }
  return null;
}
function collGroups(cfg) { const lit = arrayLit(cfg, 'const RR_COLL_GROUPS'); return lit ? vm.runInNewContext(lit.replace(/Object\.keys\(RR_GROUP_ENGINE_BUCKETS\)/, '[]')) : []; }
function manualAll(cfg) { const a = cfg.indexOf('window.MANUAL_ITEM_TYPES'); const lit = arrayLit(cfg.slice(cfg.indexOf('all:', a)), 'all:'); return lit ? vm.runInNewContext(lit) : []; }

// ── real master rows (as parseMasterRow gives them; export 2026-12-05) ──────────
const VEH_ROWS = [
  { tab: 'Menards O', itemNum: '275-9559', itemType: 'Vehicle', description: '1:48 Scale Die-Cast 1954 GMC® Sinclair® Box Truck' },
  { tab: 'Menards O', itemNum: '275-9015', itemType: 'Vehicle', description: '275-9015 1:48 Menards Gold Line Limited Edition 1956 Sinclair Fuel Truck' },
  { tab: 'Lionel MPC-Modern', itemNum: '6-21552', itemType: 'Vehicles', description: 'S.W.A.T. Team Step Van' },
  { tab: 'Lionel MPC-Modern', itemNum: '6-22505', itemType: 'Vehicles', description: 'Sparkling Springs Beverage Truck' },
  { tab: 'Lionel MPC-Modern', itemNum: '6-22449', itemType: 'Vehicles', description: 'Union Pacific Crew Bus' },
  { tab: 'Lionel MPC-Modern', itemNum: '6-37846', itemType: 'Tractor and Trailer', description: 'Pennsylvania Tractor Trailer' },
  { tab: 'Lionel MPC-Modern', itemNum: '6-22260', itemType: 'Tractor and Trailer', description: 'Ringling Bros.™ Tractor Trailer' },
  { tab: 'Other HO Brands', itemNum: '22540', itemType: 'Vehicle', description: 'Assembled Orange 1969 Fiat 128' },   // typed Vehicle by Master 3.46
];
const STAY_ROWS = [   // [row, the bucket it must keep]
  [{ tab: 'Lionel MPC-Modern', itemNum: '6-22367', itemType: 'Trucks', description: 'Scale Timken Sprung Trucks (2)' }, 'Accessory'],
  [{ tab: 'Lionel MPC-Modern', itemNum: '6-22368', itemType: 'Trucks', description: 'Scale Bettendorf Sprung Trucks (2)' }, 'Accessory'],
  [{ tab: 'Lionel MPC-Modern', itemNum: '6-26302', itemType: 'Truck', description: 'Troublesome Truck #1' }, 'Accessory'],
  [{ tab: 'MTH O', itemNum: '20-89023', itemType: 'Accessory', description: '3-Rail Die-Cast Weaver Roller Bearing Freight Car Two Truck Pack' }, 'Accessory'],
  [{ tab: 'Lionel MPC-Modern', itemNum: '38810', itemType: 'Inspection Vehicle', description: 'PRR Early Era Inspection Vehicle, CC' }, 'Motorized Unit'],
  [{ tab: 'Lionel MPC-Modern', itemNum: '6-80010', itemType: 'Die-cast Toy', description: 'Pennsylvania GG1 (Big Rugged Trains)' }, 'Accessory'],
];
// descriptions for the word readers: [text, what it must NOT be ('Vehicle') or must be]
const SAY_VEHICLE = [
  '1:48 Scale Die-Cast 1954 GMC Sinclair Box Truck', 'O Gold Line Green & White 1956 Sinclair Tow Truck',
  'Red Fire Department Peterbilt Water Tank Truck', 'Yellow School Bus Bluebird Washington High School',
  'Kenworth 990 2-Axle Day-Cab Semi Tractor', '1950 Ford 4-Door Sedan', 'Light Blue Station Wagon',
  'Chevy Pickup Truck C1500', 'Tanker Truck', 'Die-Cast Car', 'Item 22\nTow Truck', 'Police Cars (Pack of 2)', 'Flat Bed Truck', 'Flatbed Truck',
];
const NEVER_VEHICLE = [
  '3-Rail Die-Cast Weaver Roller Bearing Freight Car Two Truck Pack', 'Die-Cast Sprung Trucks',
  'Automobile Showroom Building Kit', 'Flatcar with Tow Truck', 'K819110-04-05 Chrome Semi Truck Mirror',
  'Bus Station Kit', 'Scale Timken Sprung Trucks (2)', 'Mack Truck Billboard Building Kit', 'Pulpwood Truck Load Resin',
  '1937 Chevy Junk Pickup Truck Unpainted', 'Seated Passengers On Bus Figures #1 (Set of 8)', 'Truck Terminal Kit',
  // review 2026-12-05: wheel sets written "die-cast trucks", and cars CARRYING a vehicle joined by "&" / "and"
  'Die-Cast Trucks (pair)', 'Pair of Die-Cast Trucks', 'O Scale Die-Cast Trucks', 'Diecast Truck Sideframes', 'Die-Cast Car Trucks',
  'Depressed Center Flatcar & Dump Truck', 'Flatcar and Tractor Trailer', 'Flatcar Carrying Fire Truck', 'Flat Car w/Tractor-Trailer',
  'TOFC Flatcar Tractor Trailer', 'Piggyback Flatcar & Tractor Trailer', 'Gondola & Dump Truck', 'Tow Truck\nGas Station Building',
];
// the Office reader (catalog rows) also knows operating cars by name; the import reader never had those words
const NEVER_VEHICLE_OFFICE = ['Operating Dump Truck', 'Fire Car and Fire Truck'];

function runA(tg, cfg, mnt) {
  const W = liftTG(tg); const b = (W.TYPE_BUCKETS || []).filter(x => x.id === 'Vehicle')[0];
  const labels = (W.TYPE_BUCKETS || []).map(x => x.label.toLowerCase());
  const groups = collGroups(cfg), acc = (groups.filter(g => g[0] === 'Accessories')[0] || [null, []])[1];
  return {
    bucket: !!b && b.label === 'Vehicle' && !b.onTrack && W.rrBucketOnTrack('Vehicle') === false,
    last: W.TYPE_BUCKETS[W.TYPE_BUCKETS.length - 1].id === 'Vehicle',
    alpha: labels.every((x, i) => i === 0 || labels[i - 1] < x),
    groupAcc: acc.indexOf('Vehicle') >= 0 && groups.filter(g => g[1].indexOf('Vehicle') >= 0).length === 1,
    manual: manualAll(cfg).indexOf('Vehicle') >= 0,
    diagram: /'Vehicle':\s*'accessory'/.test(mnt),
    label: W.getTypeBucketLabel({ itemType: 'Vehicle', description: 'Box Truck' }) === 'Vehicle',
    icon: W.getBucketIcon({ itemType: 'Vehicle' }) === W.getBucketIcon({ itemType: 'Accessory' }),
  };
}
function runB(tg) {
  const W = liftTG(tg), g = W.getTypeBucket, ids = (W.TYPE_BUCKETS || []).map(x => x.id);
  return {
    known: ids.indexOf('Vehicle') >= 0,   // the answer is a real bucket (a filter line, a Dashboard group), not a stray word
    veh: VEH_ROWS.map(r => [r.itemNum, g(r)]),
    stay: STAY_ROWS.map(([r, want]) => [r.itemNum, g(r), want]),
    own: g({ itemType: 'Vehicle', description: 'my tow truck', _manualRow: true }),
    neighbours: ['Building', 'Billboard', 'Promotional', 'Display Case', 'Trucks', 'Die-cast Toy', 'Figures', 'Signal'].map(t => [t, g({ itemType: t, description: '' })]),
    cases: ['vehicle', 'VEHICLE', 'Vehicles', 'die-cast vehicle'].map(t => g({ itemType: t, description: '' })),
  };
}
function runC(cfg, imp) {
  const R = liftCfgReader(cfg), I = liftImp(imp);
  return {
    cfgSay: SAY_VEHICLE.map(t => [t, R.t('', t)]), cfgNever: NEVER_VEHICLE.concat(NEVER_VEHICLE_OFFICE).map(t => [t, R.t('', t)]),
    impSay: SAY_VEHICLE.map(t => [t, I(t)]), impNever: NEVER_VEHICLE.map(t => [t, I(t)]),
    flatTow: R.t('', 'Flatcar with Tow Truck') === 'Flatcar' && I('Flatcar with Tow Truck') === 'Flatcar',
    tankCar: R.t('', 'Shell Single Dome Tank Car') === 'Tank Car' && I('Shell Single Dome Tank Car') === 'Tank Car',
  };
}
function cfgVehicleSource(cfg) { const R = liftCfgReader(cfg); const r = R.words.filter(w => w[0] === 'Vehicle')[0]; return r ? r[1].source : null; }
function impVehicleSource(imp) {
  const sb = { window: {}, console }; sb.window.window = sb.window; vm.runInNewContext(imp + ';this.__r = RR_IMP_TYPE_RULES;', sb);
  const r = (sb.__r || []).filter(x => x[1] === 'Vehicle')[0]; return r ? r[0].source : null;
}
function runD(cfg, imp, wp) {
  const cs = cfgVehicleSource(cfg), is = impVehicleSource(imp);
  return {
    same: !!cs && cs === is,
    link: /\{ type: 'Vehicle', re: \(function \(\) \{ try \{ var v = RR_TYPE_WORDS\.filter\(function \(r\) \{ return r\[0\] === 'Vehicle'; \}\)\[0\]; return v \? v\[1\]\.source : '\(\?!\)'; \} catch \(e\) \{ return '\(\?!\)'; \} \}\)\(\) \}/.test(cfg)
      && cfg.indexOf("{ type: 'Vehicle'") < cfg.indexOf("{ type: 'Accessory', re: '\\\\b(accessory") && cfg.indexOf("{ type: 'Vehicle'") > cfg.indexOf("{ type: 'Flatcar', re:"),
    photo: /RR_TYPE_WORDS\.filter\(function \(r\) \{ return r\[0\] === 'Vehicle'; \}\)/.test(wp) && wp.indexOf("return 'Vehicle';") < wp.indexOf("billboard|accessor|dealership"),
  };
}
const okA = a => a.bucket && a.last && a.alpha && a.groupAcc && a.manual && a.diagram && a.label && a.icon;
const okB = b => b.known && b.veh.every(x => x[1] === 'Vehicle') && b.stay.every(x => x[1] === x[2]) && b.own === 'Vehicle' && b.cases.every(c => c === 'Vehicle') && b.neighbours.every(x => x[1] === 'Accessory');
const okC = c => c.cfgSay.every(x => x[1] === 'Vehicle') && c.impSay.every(x => x[1] === 'Vehicle') &&
  c.cfgNever.every(x => x[1] !== 'Vehicle') && c.impNever.every(x => x[1] !== 'Vehicle') && c.flatTow && c.tankCar;

// ── A ──
section('A · the bucket list, the Dashboard group, the hand-entry list');
const A = runA(TG, CFG, MNT);
T('A1 Vehicle is a bucket, label "Vehicle", not on the track', A.bucket);
T('A2 it is the last bucket and the labels stay alphabetical', A.last && A.alpha);
T('A3 it rolls up with Accessories on the Dashboard (and only there) — the Accessories total is unchanged', A.groupAcc);
T('A4 the hand-entry Type list offers "Vehicle"', A.manual);
T('A5 the parts-diagram matcher treats a Vehicle as it treated an accessory', A.diagram);
T('A6 the label getter answers "Vehicle"; the quick-entry icon is the accessory\'s', A.label && A.icon);

// ── B ──
section('B · real master rows through the real getTypeBucket');
const B = runB(TG);
T('B1 typed "Vehicle" / "Vehicles" / "Tractor and Trailer" → Vehicle, a real bucket (Menards O, Lionel MPC-Modern, Other HO Brands)', B.known && B.veh.every(x => x[1] === 'Vehicle'), B.veh);
T('B2 wheel sets ("Trucks"), Troublesome Truck ("Truck"), MTH\'s Two Truck Pack, the inspection vehicle and the Big Rugged Trains keep their buckets', B.stay.every(x => x[1] === x[2]), B.stay);
T('B3 a member\'s own item typed "Vehicle" → Vehicle', B.own === 'Vehicle', B.own);
T('B4 the word in any case, and "die-cast vehicle" → Vehicle', B.cases.every(c => c === 'Vehicle'), B.cases);
T('B5 the words beside the edited ones keep their answer — Building, Billboard, Promotional, Display Case, Trucks, Die-cast Toy, Figures, Signal → Accessory', B.neighbours.every(x => x[1] === 'Accessory'), B.neighbours);

// ── C ──
section('C · the word readers — clear phrases only, never the bare word "truck"');
const C = runC(CFG, IMP);
T('C1 the Office reader (RR_TYPE_WORDS) reads ' + SAY_VEHICLE.length + ' vehicle names as Vehicle', C.cfgSay.every(x => x[1] === 'Vehicle'), C.cfgSay.filter(x => x[1] !== 'Vehicle'));
T('C2 … and none of ' + NEVER_VEHICLE.length + ' look-alikes (wheel sets, buildings, loads, a mirror, a bus station, figures, junk)', C.cfgNever.every(x => x[1] !== 'Vehicle'), C.cfgNever.filter(x => x[1] === 'Vehicle'));
T('C3 the spreadsheet import reads the same ' + SAY_VEHICLE.length + ' as Vehicle', C.impSay.every(x => x[1] === 'Vehicle'), C.impSay.filter(x => x[1] !== 'Vehicle'));
T('C4 … and none of the look-alikes', C.impNever.every(x => x[1] !== 'Vehicle'), C.impNever.filter(x => x[1] === 'Vehicle'));
T('C5 a flatcar carrying a tow truck is a Flatcar; a tank car is still a Tank Car (both readers)', C.flatTow && C.tankCar);

// ── D ──
section('D · ONE vehicle pattern');
const D = runD(CFG, IMP, WP);
T('D1 import-core.js\'s pattern is byte-for-byte config.js\'s', D.same);
T('D2 the Add-from-a-link reader takes config\'s pattern, after Flatcar and before Accessory', D.link);
T('D3 the photo reader asks config\'s pattern, before its building words', D.photo);

// ── E · PLANTED ──
section('E · PLANTED — each check must go red on a broken copy');
const tgNoBucket = TG.replace(/,\s*\/\/ 2026-12-05 \(vehicletype[\s\S]*?\{ id: 'Vehicle',\s*label: 'Vehicle'\s*\}/, '');
T('E1 PLANTED Vehicle taken off the bucket list: A and B go red', tgNoBucket !== TG && !okA(runA(tgNoBucket, CFG, MNT)) && !okB(runB(tgNoBucket)));
const tgTruck = TG.replace("'truck': 'Accessory'", "'truck': 'Vehicle'");
T('E2 PLANTED the bare word "truck" made a Vehicle: B goes red (Troublesome Truck)', tgTruck !== TG && !okB(runB(tgTruck)));
const tgOld = TG.replace("'vehicle': 'Vehicle'", "'vehicle': 'Accessory'").replace("'vehicles': 'Vehicle'", "'vehicles': 'Accessory'");
T('E3 PLANTED "vehicles" read as Accessory again: B goes red', tgOld !== TG && !okB(runB(tgOld)));
const tgEaten = TG.replace("'vehicle': 'Vehicle',   // 2026-12-05 (vehicletype): a vehicle is its own type\n    'promotional'", "'vehicle': 'Vehicle',   // 2026-12-05 (vehicletype): a vehicle is its own type 'promotional'");
T('E3b PLANTED the comment swallows the words after it (the build slip of 2026-12-05): B5 goes red', tgEaten !== TG && !okB(runB(tgEaten)));
const cfgNoGroup = CFG.replace("['Accessory', 'Vehicle', 'Track',", "['Accessory', 'Track',");
T('E4 PLANTED Vehicle off the Accessories group: A goes red', cfgNoGroup !== CFG && !okA(runA(TG, cfgNoGroup, MNT)));
const cfgNoManual = CFG.replace("'Accessory', 'Vehicle', 'Track', 'Transformer'", "'Accessory', 'Track', 'Transformer'");
T('E5 PLANTED Vehicle off the hand-entry list: A goes red', cfgNoManual !== CFG && !okA(runA(TG, cfgNoManual, MNT)));
const cfgBare = CFG.replace('|crane|semi)\\s+trucks?|', '|crane|semi)?\\s*trucks?|');
T('E6 PLANTED the Office pattern takes the bare word "truck": C goes red', cfgBare !== CFG && !okC(runC(cfgBare, IMP)));
const impDrift = IMP.replace('|sedans?|coupes?|convertibles?)\\b(?!', '|sedans?|coupes?)\\b(?!');
T('E7 PLANTED import-core\'s copy drifts from config\'s: D1 goes red', impDrift !== IMP && !runD(CFG, impDrift, WP).same);
const impTank = IMP.replace('\\btanker\\b(?!\\s+trucks?\\b)', '\\btanker\\b');
T('E8 PLANTED the tank rule swallows "Tanker Truck" again: C goes red', impTank !== IMP && !okC(runC(CFG, impTank)));
const cfgLateVeh = CFG.replace(/(\n\s*\/\/ 2026-12-05 \(vehicletype; \[stated\] Brad 14:30 CT[\s\S]*?\n)(\s*\['Vehicle', \/[^\n]*\n)/, '$1');
T('E9 PLANTED the Office vehicle rule removed: C and D go red', cfgLateVeh !== CFG && !okC(runC(cfgLateVeh, IMP)) && !runD(cfgLateVeh, IMP, WP).same);
// E11 the Office vehicle rule moved back in front of the rail bodies (the first build's order)
const vehLine = (CFG.match(/\n(\s*\['Vehicle', \/[^\n]*\n)/) || [])[1];
const cfgEarly = vehLine ? CFG.replace(vehLine, '').replace("  ['Intermodal', /", vehLine + "  ['Intermodal', /") : CFG;
T('E11 PLANTED the Office vehicle rule ahead of the rail bodies: C goes red ("Gondola & Dump Truck")', !!vehLine && cfgEarly !== CFG && !okC(runC(cfgEarly, IMP)));
// E12 the link reader's Vehicle entry moved in front of Flatcar
const linkLine = (CFG.match(/\n(\s*\{ type: 'Vehicle', re: [^\n]*\n)/) || [])[1];
const cfgLink = linkLine ? CFG.replace(linkLine, '\n').replace("    { type: 'Flatcar', re:", linkLine.replace(/^\n/, '') + "    { type: 'Flatcar', re:") : CFG;
T('E12 PLANTED the link reader\'s Vehicle entry ahead of Flatcar: D2 goes red', !!linkLine && cfgLink !== CFG && !runD(cfgLink, IMP, WP).link);
// E13 the photo reader no longer asks config's pattern
const wpNoCfg = WP.replace("RR_TYPE_WORDS.filter(function (r) { return r[0] === 'Vehicle'; })[0];", "null;");
T('E13 PLANTED the photo reader stops asking config\'s pattern: D3 goes red', wpNoCfg !== WP && !runD(CFG, IMP, wpNoCfg).photo);
const mntOld = MNT.replace(", 'Vehicle': 'accessory'", '');
T('E10 PLANTED the diagram seat removed: A goes red', mntOld !== MNT && !okA(runA(TG, CFG, mntOld)));

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
