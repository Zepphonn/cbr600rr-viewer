/**
 * Bodywork (lofted superellipse skins), fuel tank, air cleaner, throttle bodies
 * and the cooling system.
 */
import * as THREE from "three";
import { FRONT_AXLE, FRONT_R, REAR_AXLE, REAR_R, CRANK, CYL_TILT, CYL_Z, DECK_S, HEAD_TOP_S } from "./layout";
import { mat, type MaterialKey as MatKey } from "./materials";
import { lathe, latheZ, extrude, smoothShape, roundedRectShape, mesh, instanced, group, tube, alignY, type V3 } from "./util";
import { loftSections, refineSections, loftRings, gearShape, creasedLoft, sliceProfiles, type Section, type Profile } from "./shapes";

function skin(name: string, secs: Section[], a0: number, a1: number, material: THREE.Material, cap = false) {
  return mesh(loftSections(refineSections(secs, 5), a0, a1, 48, cap), material, name);
}
/** Build a creased panel; `mats` gives one material key per strip (last one repeats). */
function panel(name: string, profiles: Profile[], creases: number[], mats: MatKey[], opts: { mirror?: boolean; along?: number; across?: number } = {}) {
  const strips = creasedLoft(profiles, creases, opts);
  const g = new THREE.Group();
  g.name = name;
  strips.forEach((geo, i) => g.add(mesh(geo, mat(mats[Math.min(i, mats.length - 1)]), strips.length > 1 ? `${name} (${i + 1})` : name)));
  return g;
}
const mirrorPanel = (o: THREE.Object3D) => {
  // Left-hand twin of a right-hand panel: flip Z and reverse the winding.
  o.traverse((c) => {
    if (!(c instanceof THREE.Mesh)) return;
    const g = (c.geometry as THREE.BufferGeometry).clone();
    g.scale(1, 1, -1);
    const idx = g.index;
    if (idx) {
      for (let i = 0; i < idx.count; i += 3) {
        const t = idx.getX(i + 1);
        idx.setX(i + 1, idx.getX(i + 2));
        idx.setX(i + 2, t);
      }
      g.computeVertexNormals();
    }
    c.geometry.dispose();
    c.geometry = g;
  });
  return o;
};

/*
 * PC40 (2009–2012) bodywork. Panels are lofted through hand-placed sections
 * with crease lines, matching the angular "mass-centralised" styling: a short
 * pointed nose with slanted twin headlights, compact layered side fairings that
 * leave the engine exposed, a two-piece belly pan with an open centre for the
 * exhaust chamber, a short tall tank, and a slim upswept tail over the
 * centre-up muffler. All section values are [EST] from side/front photographs,
 * scaled to the [SPEC] wheelbase, seat height, length (2010) and width (685).
 */

// ---- Upper cowl, screen, headlights ------------------------------------------
// Points (right half): 0 lower edge · 1 lower face · 2 shoulder crease · 3 upper face · 4 screen edge
const UPPER_FRONT: Profile[] = [
  { x: 805, pts: [[676, 4], [680, 8], [690, 10], [700, 6], [706, 0]] },
  { x: 780, pts: [[652, 42], [662, 70], [700, 92], [735, 58], [750, 0]] },
  { x: 745, pts: [[630, 92], [640, 128], [712, 160], [790, 112], [834, 0]] },
  { x: 700, pts: [[620, 130], [628, 168], [730, 196], [835, 160], [874, 88]] },
];
const UPPER_REAR: Profile[] = [
  UPPER_FRONT[3],
  // dx rakes the trailing edge: it runs from the mirror mount down and forward to the nose
  { x: 640, pts: [[612, 160, 30], [622, 196, 28], [735, 214, 20], [865, 186, 10], [928, 138]] },
  { x: 580, pts: [[612, 178, 75], [624, 206, 70], [742, 222, 50], [890, 200, 20], [990, 160]] },
  { x: 520, pts: [[620, 186, 120], [636, 210, 110], [750, 226, 80], [910, 206, 30], [1035, 170]] },
];
/** Headlight band: strip between points 1 and 2 of the nose sections. */
const HEADLIGHT_BAND = UPPER_FRONT.slice(1);

export function buildUpperCowl() {
  const g = group("upper_cowl");
  // nose: lower face red, headlight recess black, upper faces red
  const nose = panel("upper cowl nose", UPPER_FRONT, [1, 2], ["paintRed", "plasticBlack", "paintRed"], { mirror: true });
  g.add(nose);
  g.add(panel("upper cowl sides", UPPER_REAR, [1, 2, 3], ["paintRed"], { mirror: true }));
  // ram-air intake mouth under the nose (centre slot between the headlights)
  const mouth: Profile[] = [
    { x: 790, pts: [[650, 0], [652, 24], [662, 30]] },
    { x: 760, pts: [[628, 0], [630, 62], [650, 80]] },
    { x: 720, pts: [[616, 0], [618, 110], [632, 128]] },
  ];
  g.add(panel("ram-air intake", mouth, [1], ["plasticBlack"], { mirror: true, along: 4, across: 3 }));
  // mirrors on the cowl shoulders
  [-1, 1].forEach((s) => {
    const stalk = tube([[606, 884, s * 202], [596, 902, s * 250], [584, 914, s * 282]], 7, 12, 10);
    g.add(mesh(stalk, mat("plasticBlack"), "mirror stalk"));
    const housing = loftSections(refineSections([
      { x: 600, cy: 918, cz: s * 300, hy: 4, hz: 10, n: 2 },
      { x: 584, cy: 918, cz: s * 300, hy: 30, hz: 38, n: 2.4 },
      { x: 556, cy: 918, cz: s * 300, hy: 28, hz: 36, n: 2.4 },
    ], 3), 0, 360, 32, true);
    g.add(mesh(housing, mat("paintBlack"), "mirror housing"));
  });
  return g;
}

export function buildWindscreen() {
  // Points: 0 edge on the cowl · 1 mid · 2 near-centre · 3 centre (flat crest)
  const secs: Profile[] = [
    { x: 745, pts: [[832, 1], [833, 0.6], [834, 0.3], [834, 0]] },
    { x: 700, pts: [[873, 90], [894, 56], [902, 20], [903, 0]] },
    { x: 640, pts: [[928, 140], [958, 86], [971, 30], [972, 0]] },
    { x: 600, pts: [[969, 155], [1008, 94], [1025, 32], [1026, 0]] },
    { x: 562, pts: [[1006, 165], [1060, 100], [1086, 34], [1088, 0]] },
  ];
  return group("windscreen", panel("windscreen", secs, [], ["windscreen"], { mirror: true }));
}

export function buildHeadlight() {
  const g = group("headlight");
  // lens: the headlight band of the nose, pushed 2 mm proud of the black recess
  const lens = sliceProfiles(HEADLIGHT_BAND, 1, 2, 2).map((p) => ({ ...p, x: p.x + 1.5 }));
  g.add(panel("headlight lens", lens, [], ["lens"], { mirror: true, across: 2 }));
  // reflector bowls + H7 bulbs behind each lens, aimed forward and outboard
  const bowl = lathe([[0, 0], [14, 1], [26, 8], [34, 20], [36, 30]], 32);
  bowl.scale(1.2, 1, 0.6);
  const bulb = lathe([[0, 0], [6, 0], [8, 10], [6, 20], [0, 22]], 16);
  const at = (s: number) => alignY([718, 672, s * 120], [0.86, 0.06, s * 0.5]);
  g.add(instanced(bowl, mat("reflector"), [-1, 1].map(at), "reflector bowls ×2"));
  g.add(instanced(bulb, mat("lens"), [-1, 1].map(at), "H7 bulbs"));
  return g;
}

// ---- Side fairings -------------------------------------------------------------
// Middle cowl (right). Points top→bottom: 0 top edge · 1 upper crease · 2 belly of panel · 3 lower crease · 4 lower edge.
// dx on the last section rakes the trailing edge forward at the bottom.
const MIDDLE_FRONT: Profile[] = [
  // front edge tucks under the raked trailing edge of the upper cowl
  { x: 520, pts: [[790, 200, 60], [748, 212, 80], [650, 220, 110], [545, 218, 90], [468, 206, 40]] },
  { x: 440, pts: [[800, 212], [752, 230], [652, 242], [522, 240], [432, 226]] },
  { x: 340, pts: [[792, 226], [745, 246], [642, 250], [522, 246], [462, 236]] },
];
const MIDDLE_REAR: Profile[] = [
  MIDDLE_FRONT[2],
  { x: 250, pts: [[778, 228, -10], [732, 246, -4], [642, 250, 0], [560, 246, 10], [520, 238, 18]] },
  { x: 175, pts: [[760, 226, -70], [718, 244, -50], [652, 246, -10], [612, 242, 30], [592, 236, 60]] },
];
function middleCowl(name: string) {
  const g = group(name);
  g.add(panel("middle cowl", MIDDLE_FRONT, [1, 3], ["paintRed"]));
  // rear: the band between the creases is the black layered vent
  g.add(panel("middle cowl tail", MIDDLE_REAR, [1, 2, 3], ["paintRed", "plasticBlack", "plasticBlack", "paintRed"]));
  return g;
}
export const buildMiddleCowlR = () => middleCowl("middle_cowl_r");
export const buildMiddleCowlL = () => mirrorPanel(middleCowl("middle_cowl_l"));

// Lower cowl (right half of the belly pan). Points: 0 top edge · 1 side · 2 lower crease · 3 bottom corner · 4 inner lip (open centre).
const LOWER: Profile[] = [
  { x: 430, pts: [[420, 214], [372, 228], [262, 214], [196, 152], [184, 62]] },
  { x: 330, pts: [[400, 240], [340, 248], [222, 236], [158, 162], [146, 62]] },
  { x: 200, pts: [[380, 248], [320, 252], [214, 240], [152, 168], [140, 62]] },
  { x: 80, pts: [[350, 242], [300, 244], [226, 232], [160, 162], [148, 62]] },
  { x: -20, pts: [[310, 220, -10], [280, 224, -5], [236, 214, 0], [194, 152, 8], [184, 62, 14]] },
];
function lowerCowl(name: string) {
  return group(name, panel("under cowl", LOWER, [2, 3], ["paintBlack"]));
}
export const buildLowerCowlR = () => lowerCowl("lower_cowl_r");
export const buildLowerCowlL = () => mirrorPanel(lowerCowl("lower_cowl_l"));

export function buildFrontFender() {
  // Short hugging fender: top deck with a centre crease, sides drop at a crease.
  const g = group("front_fender");
  const mk = (z0: number, z1: number, drop0: number, drop1: number) => {
    const rings: V3[][] = [];
    const nA = 24;
    for (let i = 0; i <= nA; i++) {
      const alpha = THREE.MathUtils.degToRad(38 + (i / nA) * 80);
      const taper = Math.sin((i / nA) * Math.PI) ** 0.35;
      const ring: V3[] = [];
      for (let j = 0; j <= 8; j++) {
        const t = j / 8;
        const z = (z0 + (z1 - z0) * t) * (0.75 + 0.25 * taper);
        const r = FRONT_R + 30 - (drop0 + (drop1 - drop0) * t * t) * taper;
        ring.push([FRONT_AXLE[0] + Math.cos(alpha) * r, FRONT_AXLE[1] + Math.sin(alpha) * r, z]);
      }
      rings.push(ring);
    }
    return loftRings(rings, false);
  };
  g.add(mesh(mk(0, 58, 0, 6), mat("paintRed"), "front fender deck"));
  g.add(mesh(mk(0, -58, 0, 6), mat("paintRed"), "front fender deck"));
  [-1, 1].forEach((s) => {
    const rings: V3[][] = [];
    for (let i = 0; i <= 24; i++) {
      const alpha = THREE.MathUtils.degToRad(38 + (i / 24) * 80);
      const taper = Math.sin((i / 24) * Math.PI) ** 0.35;
      const zt = s * 58 * (0.75 + 0.25 * taper);
      const rt = FRONT_R + 30 - 6 * taper;
      const ring: V3[] = [];
      for (let j = 0; j <= 4; j++) {
        const t = j / 4;
        const r = rt - t * 38 * taper;
        ring.push([FRONT_AXLE[0] + Math.cos(alpha) * r, FRONT_AXLE[1] + Math.sin(alpha) * r, zt + s * t * 14]);
      }
      rings.push(ring);
    }
    g.add(mesh(loftRings(rings, false), mat("paintRed"), "front fender side"));
  });
  return g;
}

// ---- Tank, seat, tail ------------------------------------------------------------
export function buildTankCover() {
  // Black top cover between the steering head and the tank (air-cleaner cover).
  const secs: Profile[] = [
    { x: 410, pts: [[830, 62], [856, 82], [872, 62], [878, 22], [878, 0]] },
    { x: 360, pts: [[808, 98], [852, 118], [890, 92], [900, 30], [900, 0]] },
    { x: 300, pts: [[798, 94], [846, 124], [902, 106], [930, 36], [931, 0]] },
  ];
  return group("tank_cover", panel("tank front cover", secs, [1, 2], ["paintBlack"], { mirror: true }));
}

export function buildSeat() {
  // Points: 0 lower edge · 1 side crease · 2 top edge crease · 3 near-centre · 4 centre
  const secs: Profile[] = [
    { x: -110, pts: [[792, 96], [812, 104], [826, 90], [830, 30], [830, 0]] },
    { x: -240, pts: [[782, 128], [808, 136], [828, 122], [832, 40], [832, 0]] },
    { x: -380, pts: [[812, 122], [835, 128], [850, 112], [853, 40], [853, 0]] },
    { x: -462, pts: [[840, 100], [858, 104], [870, 88], [873, 30], [873, 0]] },
  ];
  return group("seat", panel("rider seat", secs, [1, 2], ["seatVinyl"], { mirror: true }));
}

// Tail (right half). Points: 0 lower edge · 1 lower crease · 2 flank · 3 upper crease · 4 top edge under the seats
const TAIL: Profile[] = [
  { x: -300, pts: [[700, 150], [720, 160], [770, 158], [800, 140], [812, 118]] },
  { x: -450, pts: [[728, 150], [748, 158], [802, 154], [838, 138], [848, 112]] },
  { x: -600, pts: [[762, 138], [778, 145], [836, 140], [876, 124], [886, 102]] },
  { x: -760, pts: [[800, 118], [815, 124], [872, 118], [910, 100], [920, 80]] },
  { x: -880, pts: [[838, 92], [850, 96], [900, 88], [932, 70], [942, 42]] },
  { x: -970, pts: [[880, 50], [888, 52], [918, 46], [945, 30], [954, 0]] },
  { x: -1006, pts: [[912, 6], [915, 6], [930, 5], [946, 3], [950, 0]] },
];
export const buildTailCowl = () =>
  group("tail_cowl", panel("tail cowl", TAIL, [1, 3], ["plasticBlack", "paintRed", "paintRed"], { mirror: true }));

export function buildSeatCowl() {
  // Pillion seat cover sitting between the tail's top edges. Points: edge · mid · near-centre · centre
  const secs: Profile[] = [
    { x: -462, pts: [[848, 110], [864, 70], [868, 24], [868, 0]] },
    { x: -600, pts: [[886, 102], [906, 62], [911, 22], [911, 0]] },
    { x: -760, pts: [[920, 80], [940, 46], [944, 18], [944, 0]] },
    { x: -875, pts: [[941, 44], [950, 24], [952, 10], [952, 0]] },
  ];
  return group("seat_cowl", panel("rear seat cowl", secs, [], ["paintBlack"], { mirror: true }));
}

export function buildRearFenderB() {
  const g = group("rear_fender_b");
  const plate = extrude(smoothShape([[-800, 760], [-930, 820], [-1010, 700], [-1000, 560], [-960, 550], [-940, 690], [-860, 730]]), 120, 2);
  g.add(mesh(plate, mat("plasticBlack"), "rear fender B / plate hanger"));
  const lamp = lathe([[0, 0], [8, 0], [8, 10], [0, 12]], 16);
  lamp.rotateZ(Math.PI / 2);
  lamp.translate(-1005, 600, 0);
  g.add(mesh(lamp, mat("lens"), "licence lamp"));
  return g;
}

export function buildRearHugger() {
  const rings: V3[][] = [];
  for (let i = 0; i <= 20; i++) {
    const alpha = THREE.MathUtils.degToRad(40 + (i / 20) * 70);
    const ring: V3[] = [];
    for (let j = 0; j <= 16; j++) {
      const th = THREE.MathUtils.degToRad(-70 + (j / 16) * 140);
      const r = REAR_R + 26 - 30 * (1 - Math.cos(th));
      ring.push([REAR_AXLE[0] + Math.cos(alpha) * r, REAR_AXLE[1] + Math.sin(alpha) * r, Math.sin(th) * 104]);
    }
    rings.push(ring);
  }
  return group("rear_hugger", mesh(loftRings(rings, false), mat("plasticBlack"), "mud guard (hugger)"));
}

// ---- Fuel & intake ---------------------------------------------------------------
export function buildFuelTank() {
  // Short, tall PC40 tank: flat top deck, sharp shoulder crease, pinched knee recess.
  // Points: 0 bottom edge · 1 knee · 2 side crease · 3 top-deck crease · 4 near-centre · 5 centre
  const secs: Profile[] = [
    { x: 300, pts: [[805, 90], [835, 118], [880, 126], [922, 96], [934, 30], [935, 0]] },
    { x: 200, pts: [[780, 150], [830, 172], [900, 178], [956, 138], [970, 40], [971, 0]] },
    { x: 80, pts: [[770, 160], [820, 184], [895, 186], [952, 148], [968, 44], [969, 0]] },
    { x: -40, pts: [[790, 150], [830, 160], [880, 162], [922, 126], [936, 40], [937, 0]] },
    { x: -150, pts: [[806, 100], [820, 106], [840, 104], [854, 82], [860, 26], [860, 0]] },
  ];
  const g = group("fuel_tank", panel("fuel tank shell", secs, [2, 3], ["paintRed"], { mirror: true }));
  const cap = lathe([[0, 0], [38, 0], [40, 4], [40, 12], [30, 16], [0, 16]], 40);
  cap.applyMatrix4(alignY([110, 968, 0], [-0.15, 1, 0]));
  g.add(mesh(cap, mat("billetAluminium"), "filler cap"));
  const bolts = lathe([[0, 0], [4, 0], [4, 3], [0, 3]], 10);
  const bm: THREE.Matrix4[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    bm.push(alignY([110 + Math.cos(a) * 34 - 2.6, 973 + 0.4, Math.sin(a) * 34], [-0.15, 1, 0]));
  }
  g.add(instanced(bolts, mat("zincBolt"), bm, "cap bolts"));
  return g;
}

export function buildAirbox() {
  const g = group("airbox");
  const secs: Section[] = [
    { x: 330, cy: 700, hy: 40, hz: 120, n: 3 },
    { x: 260, cy: 708, hy: 62, hz: 140, n: 3.4 },
    { x: 120, cy: 708, hy: 62, hz: 140, n: 3.4 },
    { x: 40, cy: 696, hy: 44, hz: 120, n: 3 },
  ];
  g.add(skin("air cleaner housing", secs, 0, 360, mat("plasticBlack"), true));
  const element = extrude(roundedRectShape(150, 220, 10), 22, 2);
  element.rotateX(-Math.PI / 2);
  element.translate(190, 740, 0);
  g.add(mesh(element, mat("carbonFilter"), "filter element"));
  // Ram-air ducts forward to the nose
  [-1, 1].forEach((s) => {
    const duct = tube([[330, 720, s * 62], [450, 742, s * 70], [620, 712, s * 56], [770, 650, s * 24]], 21, 40, 18);
    g.add(mesh(duct, mat("plasticBlack"), "ram-air duct"));
  });
  // Upper (secondary) injectors of the dual-stage PGM-DSFI
  const inj = lathe([[0, 0], [5, 0], [7, 8], [7, 40], [9, 44], [9, 58], [0, 58]], 16);
  const im = CYL_Z.map((z) => alignY([170, 720, z], [0.5, -1, 0]));
  g.add(instanced(inj, mat("plasticBlack"), im, "upper injectors ×4"));
  return g;
}

function intakeFrame() {
  const g = new THREE.Group();
  g.position.set(CRANK[0], CRANK[1], 0);
  g.rotation.z = -CYL_TILT;
  return g;
}

export function buildThrottleBodies() {
  const g = group("throttle_bodies");
  const f = intakeFrame();
  const body = lathe([[20, 0], [27, 0], [27, 18], [24, 22], [24, 58], [28, 62], [28, 72], [20, 72]], 36);
  const funnel = lathe([[20, 0], [23, 0], [26, 16], [34, 30], [38, 34], [36, 36], [24, 22], [20, 18]], 36);
  const tm: THREE.Matrix4[] = [];
  const fm: THREE.Matrix4[] = [];
  const dir = new THREE.Vector3(-Math.sin(0.55), Math.cos(0.55), 0);
  CYL_Z.forEach((z) => {
    const base = alignY([-88 - 20, DECK_S + 62 + 14, z], [dir.x, dir.y, 0]);
    tm.push(base);
    fm.push(base.clone().multiply(new THREE.Matrix4().makeTranslation(0, 72, 0)));
  });
  f.add(instanced(body, mat("castAluminium"), tm, "throttle bodies Ø40 ×4"));
  f.add(instanced(funnel, mat("plasticBlack"), fm, "velocity stacks ×4"));
  // throttle shaft through all four bodies
  const shaft = latheZ([[0, -150], [4, -150], [4, 150], [0, 150]], 12);
  shaft.translate(-88 - 20 + dir.x * 40, DECK_S + 76 + dir.y * 40, 0);
  f.add(mesh(shaft, mat("steel"), "throttle shaft"));
  const pulley = latheZ([[0, 0], [22, 0], [22, 10], [0, 10]], 32);
  pulley.translate(-88 - 20 + dir.x * 40, DECK_S + 76 + dir.y * 40, 150);
  f.add(mesh(pulley, mat("billetAluminium"), "throttle drum"));
  // lower (primary) injectors
  const inj = lathe([[0, 0], [5, 0], [7, 8], [7, 36], [9, 40], [9, 52], [0, 52]], 16);
  f.add(instanced(inj, mat("plasticBlack"), CYL_Z.map((z) => alignY([-88 - 6, DECK_S + 60, z + 24], [0.4, 1, 0])), "primary injectors ×4"));
  // fuel rail
  const rail = latheZ([[0, -140], [8, -140], [8, 140], [0, 140]], 16);
  rail.translate(-88 + 6, DECK_S + 112, 24);
  f.add(mesh(rail, mat("billetAluminium"), "fuel pipe"));
  g.add(f);
  return g;
}

// ---- Cooling -------------------------------------------------------------------
const RAD = { x: 372, y0: 384, y1: 654, tilt: THREE.MathUtils.degToRad(8), halfW: 186, thick: 30 };
function radFrame() {
  const g = new THREE.Group();
  g.position.set(RAD.x, RAD.y0, 0);
  g.rotation.z = RAD.tilt;
  return g;
}

export function buildRadiator() {
  const g = group("radiator");
  const f = radFrame();
  const h = RAD.y1 - RAD.y0;
  // curved core: loft sections across Z with slight wrap
  const core = extrude(roundedRectShape(RAD.thick, h, 3, -RAD.thick / 2, h / 2), RAD.halfW * 2 - 40, 0);
  f.add(mesh(core, mat("radiatorCore"), "core"));
  // fins: thin vertical plates instanced
  const fin = extrude(roundedRectShape(RAD.thick + 1, h - 8, 0.4, -RAD.thick / 2, h / 2), 0.25, 0);
  const fm: THREE.Matrix4[] = [];
  for (let z = -RAD.halfW + 22; z <= RAD.halfW - 22; z += 4) fm.push(new THREE.Matrix4().makeTranslation(0, 0, z));
  f.add(instanced(fin, mat("castAluminium"), fm, `cooling fins ×${fm.length}`));
  // side tanks
  const tank = extrude(roundedRectShape(RAD.thick + 10, h + 16, 8, -RAD.thick / 2, h / 2), 20, 2);
  f.add(instanced(tank, mat("castAluminium"), [-1, 1].map((s) => new THREE.Matrix4().makeTranslation(0, 0, s * (RAD.halfW - 10))), "side tanks"));
  // filler neck + cap
  const neck = lathe([[0, 0], [14, 0], [14, 20], [17, 22], [17, 30], [0, 30]], 24);
  neck.translate(-4, h + 8, RAD.halfW - 20);
  f.add(mesh(neck, mat("chrome"), "radiator cap"));
  g.add(f);
  return g;
}

export function buildCoolingFan() {
  const g = group("cooling_fan");
  const f = radFrame();
  const hub = latheZ([[0, 0], [30, 0], [34, 6], [34, 30], [0, 30]], 32);
  hub.rotateY(Math.PI / 2);
  hub.translate(-RAD.thick / 2 - 34, 150, 70);
  f.add(mesh(hub, mat("engineBlack"), "fan motor"));
  const blade = extrude(smoothShape([[30, -8], [100, -22], [108, 4], [32, 10]]), 2, 0.5);
  const bm: THREE.Matrix4[] = [];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    bm.push(
      new THREE.Matrix4()
        .makeTranslation(-RAD.thick / 2 - 12, 150, 70)
        .multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2))
        .multiply(new THREE.Matrix4().makeRotationZ(a))
        .multiply(new THREE.Matrix4().makeRotationX(0.35)),
    );
  }
  f.add(instanced(blade, mat("plasticBlack"), bm, "fan blades ×7"));
  const shroud = latheZ([[110, 0], [114, 0], [114, 18], [110, 18]], 48);
  shroud.rotateY(Math.PI / 2);
  shroud.translate(-RAD.thick / 2 - 24, 150, 70);
  f.add(mesh(shroud, mat("plasticBlack"), "shroud"));
  g.add(f);
  return g;
}

export function buildRadiatorHoses() {
  const g = group("radiator_hoses");
  // thermostat outlet on the head (left rear) → radiator top left
  const head = new THREE.Vector3(-40, DECK_S + 40, -180).applyAxisAngle(new THREE.Vector3(0, 0, 1), -CYL_TILT).add(new THREE.Vector3(CRANK[0], CRANK[1], 0));
  g.add(mesh(tube([[head.x, head.y, head.z], [head.x + 80, head.y + 60, -200], [RAD.x - 50, RAD.y1 - 10, -180], [RAD.x - 18, RAD.y1 - 20, -168]], 15, 40, 18), mat("hose"), "upper hose"));
  g.add(mesh(tube([[RAD.x - 10, RAD.y0 + 20, -168], [RAD.x - 60, RAD.y0 - 20, -200], [CRANK[0] + 40, CRANK[1] - 50, -214], [CRANK[0] - 26, CRANK[1] - 66, -205]], 15, 40, 18), mat("hose"), "lower hose"));
  const clamp = latheZ([[15, -4], [17.5, -4], [17.5, 4], [15, 4]], 24);
  g.add(instanced(clamp, mat("stainless"), [new THREE.Matrix4().makeTranslation(RAD.x - 18, RAD.y1 - 20, -172), new THREE.Matrix4().makeTranslation(RAD.x - 10, RAD.y0 + 20, -172)], "hose clamps"));
  return g;
}

export function buildReserveTank() {
  const g = group("reserve_tank");
  const shape = smoothShape([[0, 0], [110, 0], [120, 60], [60, 120], [0, 90]]);
  const t = extrude(shape, 46, 6);
  t.translate(150, 250, 150);
  g.add(mesh(t, mat("coolant"), "reserve tank"));
  const cap = lathe([[0, 0], [14, 0], [14, 16], [0, 16]], 24);
  cap.translate(215, 365, 150);
  g.add(mesh(cap, mat("plasticBlack"), "reserve cap"));
  return g;
}

export function buildIgnitionCoils() {
  const g = group("ignition_coils");
  const f = intakeFrame();
  const coil = lathe([[0, 0], [9, 0], [10, 6], [10, 74], [13, 78], [18, 82], [18, 104], [0, 104]], 20);
  f.add(instanced(coil, mat("plasticBlack"), CYL_Z.map((z) => new THREE.Matrix4().makeTranslation(0, DECK_S + 70, z)), "stick coils ×4"));
  const conn = extrude(roundedRectShape(22, 14, 3), 18, 1);
  conn.translate(0, HEAD_TOP_S + 60, 0);
  f.add(instanced(conn, mat("plasticBlack"), CYL_Z.map((z) => new THREE.Matrix4().makeTranslation(-16, 0, z)), "coil connectors"));
  g.add(f);
  return g;
}

export { gearShape };
