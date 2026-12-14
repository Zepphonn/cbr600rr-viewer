/**
 * Bodywork (lofted superellipse skins), fuel tank, air cleaner, throttle bodies
 * and the cooling system.
 */
import * as THREE from "three";
import { FRONT_AXLE, FRONT_R, REAR_AXLE, REAR_R, CRANK, CYL_TILT, CYL_Z, DECK_S, HEAD_TOP_S } from "./layout";
import { mat } from "./materials";
import { lathe, latheZ, extrude, smoothShape, roundedRectShape, mesh, instanced, group, tube, alignY, type V3 } from "./util";
import { loftSections, refineSections, loftRings, gearShape, type Section } from "./shapes";

function skin(name: string, secs: Section[], a0: number, a1: number, material: THREE.Material, cap = false) {
  return mesh(loftSections(refineSections(secs, 5), a0, a1, 48, cap), material, name);
}
const mirrorArc = (a0: number, a1: number): [number, number] => [180 - a1, 180 - a0];

// ---- Upper cowl, screen, headlights ------------------------------------------
const UPPER: Section[] = [
  { x: 1008, cy: 676, hy: 18, hz: 30, n: 2.1 },
  { x: 975, cy: 700, hy: 70, hz: 118, n: 2.3 },
  { x: 900, cy: 746, hy: 132, hz: 182, n: 2.5 },
  { x: 790, cy: 792, hy: 186, hz: 226, n: 2.6 },
  { x: 705, cy: 804, hy: 196, hz: 236, n: 2.6 },
];

export function buildUpperCowl() {
  const g = group("upper_cowl", skin("upper cowl shell", UPPER, -32, 212, mat("paintRed")));
  // mirrors
  [-1, 1].forEach((s) => {
    const stalk = tube([[760, 900, s * 200], [740, 935, s * 250], [722, 950, s * 272]], 6, 12, 10);
    g.add(mesh(stalk, mat("plasticBlack"), "mirror stalk"));
    const housing = loftSections(refineSections([
      { x: 730, cy: 952, cz: s * 300, hy: 4, hz: 10, n: 2 },
      { x: 712, cy: 952, cz: s * 300, hy: 32, hz: 42, n: 2.6 },
      { x: 690, cy: 952, cz: s * 300, hy: 34, hz: 44, n: 2.6 },
    ], 3), 0, 360, 32, true);
    g.add(mesh(housing, mat("paintBlack"), "mirror housing"));
  });
  return g;
}

export function buildWindscreen() {
  const secs: Section[] = [
    { x: 770, cy: 930, hy: 70, hz: 150, n: 2.2 },
    { x: 690, cy: 990, hy: 66, hz: 140, n: 2.2 },
    { x: 610, cy: 1042, hy: 60, hz: 118, n: 2.2 },
  ];
  return group("windscreen", skin("windscreen", secs, 28, 152, mat("windscreen")));
}

export function buildHeadlight() {
  const g = group("headlight");
  const bowl = lathe([[0, 0], [14, 1], [30, 8], [42, 22], [46, 34], [46, 36]], 40);
  bowl.scale(1.35, 1, 0.72);
  bowl.rotateZ(-Math.PI / 2); // lathe axis +Y → +X: dish opens forward
  const bm = [-1, 1].map((s) => new THREE.Matrix4().makeTranslation(915, 704, s * 72));
  g.add(instanced(bowl, mat("reflector"), bm, "reflector bowls ×2"));
  const bulb = lathe([[0, 0], [6, 0], [8, 10], [6, 20], [0, 22]], 16);
  bulb.rotateZ(-Math.PI / 2);
  g.add(instanced(bulb, mat("lens"), [-1, 1].map((s) => new THREE.Matrix4().makeTranslation(925, 704, s * 72)), "H7 bulbs"));
  const lensSecs: Section[] = [
    { x: 1000, cy: 698, hy: 26, hz: 46, n: 2.2 },
    { x: 990, cy: 702, hy: 40, hz: 118, n: 2.8 },
    { x: 975, cy: 706, hy: 44, hz: 140, n: 3 },
  ];
  g.add(mesh(loftSections(refineSections(lensSecs, 4), -90, 270, 48), mat("lens"), "headlight lens"));
  return g;
}

// ---- Side panels ---------------------------------------------------------------
const MIDDLE: Section[] = [
  { x: 760, cy: 700, hy: 170, hz: 228, n: 2.4 },
  { x: 600, cy: 610, hy: 262, hz: 244, n: 2.6 },
  { x: 420, cy: 570, hy: 255, hz: 222, n: 2.8 },
  { x: 260, cy: 566, hy: 232, hz: 206, n: 2.8 },
  { x: 130, cy: 586, hy: 200, hz: 192, n: 2.6 },
];
export const buildMiddleCowlR = () => group("middle_cowl_r", skin("right middle cowl", MIDDLE, -62, 38, mat("paintRed")));
export const buildMiddleCowlL = () => {
  const [a, b] = mirrorArc(-62, 38);
  return group("middle_cowl_l", skin("left middle cowl", MIDDLE, a, b, mat("paintRed")));
};

const LOWER: Section[] = [
  { x: 470, cy: 310, hy: 150, hz: 182, n: 2.4 },
  { x: 320, cy: 330, hy: 196, hz: 226, n: 2.6 },
  { x: 140, cy: 334, hy: 192, hz: 236, n: 2.8 },
  { x: -10, cy: 336, hy: 176, hz: 226, n: 2.6 },
];
export const buildLowerCowlR = () => group("lower_cowl_r", skin("right under cowl", LOWER, -90, -14, mat("paintBlack")));
export const buildLowerCowlL = () => {
  const [a, b] = mirrorArc(-90, -14);
  return group("lower_cowl_l", skin("left under cowl", LOWER, a, b, mat("paintBlack")));
};

export function buildFrontFender() {
  const rings: V3[][] = [];
  const nA = 26;
  for (let i = 0; i <= nA; i++) {
    const alpha = THREE.MathUtils.degToRad(18 + (i / nA) * 112);
    const ring: V3[] = [];
    for (let j = 0; j <= 20; j++) {
      const th = THREE.MathUtils.degToRad(-78 + (j / 20) * 156);
      const r = FRONT_R + 24 - 26 * (1 - Math.cos(th));
      const z = Math.sin(th) * 74;
      ring.push([FRONT_AXLE[0] + Math.cos(alpha) * r, FRONT_AXLE[1] + Math.sin(alpha) * r, z]);
    }
    rings.push(ring);
  }
  return group("front_fender", mesh(loftRings(rings, false), mat("paintRed"), "front fender"));
}

export function buildTankCover() {
  const secs: Section[] = [
    { x: 440, cy: 880, hy: 20, hz: 70, n: 2.4 },
    { x: 400, cy: 890, hy: 46, hz: 120, n: 2.6 },
    { x: 330, cy: 880, hy: 62, hz: 150, n: 2.8 },
    { x: 290, cy: 868, hy: 64, hz: 154, n: 2.8 },
  ];
  return group("tank_cover", skin("tank front cover", secs, -10, 190, mat("paintBlack")));
}

export function buildSeat() {
  const secs: Section[] = [
    { x: -110, cy: 784, hy: 22, hz: 112, n: 3 },
    { x: -240, cy: 790, hy: 30, hz: 134, n: 3.4 },
    { x: -390, cy: 806, hy: 26, hz: 110, n: 3.2 },
    { x: -460, cy: 826, hy: 18, hz: 82, n: 3 },
  ];
  return group("seat", skin("rider seat", secs, 0, 360, mat("seatVinyl"), true));
}

const TAIL: Section[] = [
  { x: -300, cy: 724, hy: 58, hz: 150, n: 2.6 },
  { x: -460, cy: 784, hy: 78, hz: 140, n: 2.8 },
  { x: -660, cy: 852, hy: 74, hz: 112, n: 2.8 },
  { x: -860, cy: 900, hy: 54, hz: 76, n: 2.6 },
  { x: -985, cy: 918, hy: 26, hz: 34, n: 2.4 },
];
export const buildTailCowl = () => group("tail_cowl", skin("tail cowl", TAIL, -58, 238, mat("paintRed")));

export function buildSeatCowl() {
  const secs: Section[] = [
    { x: -470, cy: 846, hy: 16, hz: 104, n: 3 },
    { x: -560, cy: 874, hy: 40, hz: 104, n: 3.2 },
    { x: -700, cy: 900, hy: 44, hz: 94, n: 3.2 },
    { x: -800, cy: 918, hy: 30, hz: 74, n: 3 },
  ];
  return group("seat_cowl", skin("rear seat cowl", secs, 0, 180, mat("paintBlack")));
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
  const secs: Section[] = [
    { x: 290, cy: 844, hy: 56, hz: 112, n: 2.6 },
    { x: 200, cy: 868, hy: 96, hz: 152, n: 2.8 },
    { x: 80, cy: 864, hy: 110, hz: 162, n: 3 },
    { x: -40, cy: 832, hy: 104, hz: 152, n: 3 },
    { x: -140, cy: 792, hy: 66, hz: 110, n: 2.8 },
  ];
  const g = group("fuel_tank", skin("fuel tank shell", secs, 0, 360, mat("paintRed"), true));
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
    const duct = tube([[330, 720, s * 62], [450, 750, s * 70], [640, 740, s * 62], [940, 704, s * 26]], 21, 40, 18);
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
