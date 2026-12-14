/**
 * Engine internals & cases. Parts above the crankcase split are modelled in a
 * cylinder-local frame (origin = crank centre, +Y = cylinder axis, +X = exhaust
 * side) via cylFrame(); case halves and covers are modelled in bike space.
 */
import * as THREE from "three";
import {
  BORE, STROKE, CRANK, CYL_TILT, CYL_Z, CYL_PITCH, CONROD_LEN, PISTON_COMP_H, DECK_S, HEAD_TOP_S,
  CAM_S, CAM_SPREAD, CRANK_PHASE, MAINSHAFT, COUNTERSHAFT, CHAIN_Z,
} from "./layout";
import { mat } from "./materials";
import {
  lathe, latheX, latheZ, extrude, roundedRectShape, smoothShape, mesh, instanced, group, hexBoltGeometry,
  socketBoltGeometry, mergeSimple, tube, type V3,
} from "./util";
import { gearShape, camLobeShape, helixGeometry } from "./shapes";
import { PC40_SPECS } from "@/data/cbr600rr/specs";

const HALF_LEN = 1.5 * CYL_PITCH + 52; // head/cover half-length along Z
/** Primary drive plane (outboard of the #4 crank web). */
const PRIMARY_Z = 150;
/** Primary gear radii from the verified 2.111 primary reduction and the (estimated) crank–mainshaft distance. */
function primaryRadii() {
  const a = Math.hypot(CRANK[0] - MAINSHAFT[0], CRANK[1] - MAINSHAFT[1]);
  const drive = a / (1 + PC40_SPECS.transmission.primaryReduction);
  return { drive, driven: a - drive };
}
const R = STROKE / 2;

function cylFrame(name: string) {
  const g = new THREE.Group();
  g.name = name;
  g.position.set(CRANK[0], CRANK[1], 0);
  g.rotation.z = -CYL_TILT;
  return g;
}

/** Horizontal slab: shape drawn in (x,z), extruded along +Y, centred at y. */
function slab(shape: THREE.Shape, thickness: number, y: number, bevel = 0) {
  const g = extrude(shape, thickness, bevel);
  g.rotateX(-Math.PI / 2);
  g.translate(0, y, 0);
  return g;
}

/** Side-profile solid: shape in (x,y) bike/local space, extruded across Z. */
function sideSolid(pts: [number, number][], width: number, z = 0, bevel = 3) {
  const g = extrude(smoothShape(pts, 96), width, bevel);
  g.translate(0, 0, z);
  return g;
}

function pistonS(phase: number) {
  return R * Math.cos(phase) + Math.sqrt(CONROD_LEN ** 2 - (R * Math.sin(phase)) ** 2);
}

// --------------------------------------------------------------------------
export function buildValveCover() {
  const g = cylFrame("valve_cover");
  const shape = roundedRectShape(178, HALF_LEN * 2, 26);
  // Spark-plug wells as holes through the cover
  CYL_Z.forEach((z) => {
    const h = new THREE.Path();
    h.absarc(0, -z, 15, 0, Math.PI * 2, true);
    shape.holes.push(h);
  });
  const body = slab(shape, 26, HEAD_TOP_S + 18, 9);
  g.add(mesh(body, mat("magnesiumCover"), "cover shell"));
  // Raised ribs between plug wells
  const ribShape = roundedRectShape(150, 8, 4);
  const ribs: THREE.Matrix4[] = [];
  [-1, 0, 1].forEach((k) => ribs.push(new THREE.Matrix4().makeTranslation(0, 0, k * CYL_PITCH)));
  const ribGeo = slab(ribShape, 10, HEAD_TOP_S + 36, 2);
  g.add(instanced(ribGeo, mat("magnesiumCover"), ribs, "cover ribs"));
  // Gasket
  const gasket = slab(roundedRectShape(182, HALF_LEN * 2 + 4, 28), 2.5, HEAD_TOP_S + 3);
  g.add(mesh(gasket, mat("rubber"), "cover gasket"));
  // Cover bolts (M6 flange w/ rubber grommets) ×8 — instanced
  const bolt = hexBoltGeometry(6, 22);
  const m: THREE.Matrix4[] = [];
  [-1, 1].forEach((sx) =>
    [-1.5, -0.5, 0.5, 1.5].forEach((k) => {
      m.push(new THREE.Matrix4().makeTranslation(sx * 72, HEAD_TOP_S + 34, k * CYL_PITCH + (k > 0 ? 18 : -18)));
    }),
  );
  g.add(instanced(bolt, mat("zincBolt"), m, "cover bolts M6"));
  return g;
}

export function buildCamshafts() {
  const g = cylFrame("camshafts");
  [-1, 1].forEach((side) => {
    const x = (side * CAM_SPREAD) / 2;
    // shaft with journals
    const shaft = latheZ(
      [
        [0, -HALF_LEN + 8],
        [11, -HALF_LEN + 8],
        [11, HALF_LEN - 30],
        [12.5, HALF_LEN - 30],
        [12.5, HALF_LEN - 8],
        [0, HALF_LEN - 8],
      ],
      32,
    );
    shaft.translate(x, CAM_S, 0);
    g.add(mesh(shaft, mat("forgedSteel"), side < 0 ? "intake camshaft" : "exhaust camshaft"));
    // 8 lobes (2 per cylinder), instanced
    const lobe = extrude(camLobeShape(15, side < 0 ? 8.6 : 7.8), 14, 0.6);
    const lm: THREE.Matrix4[] = [];
    CYL_Z.forEach((cz, ci) =>
      [-13, 13].forEach((dz) => {
        const rot = new THREE.Matrix4().makeRotationZ(CRANK_PHASE[ci] / 2 + side * 0.7);
        lm.push(new THREE.Matrix4().makeTranslation(x, CAM_S, cz + dz).multiply(rot));
      }),
    );
    g.add(instanced(lobe, mat("forgedSteel"), lm, "cam lobes"));
    // Journals (wider bands)
    const journal = latheZ([[0, -6], [13.5, -6], [13.5, 6], [0, 6]], 32);
    const jm = [-2, -1, 0, 1, 2].map((k) => new THREE.Matrix4().makeTranslation(x, CAM_S, k * CYL_PITCH * 0.98));
    g.add(instanced(journal, mat("billetAluminium"), jm, "cam journals"));
    // Cam sprocket (right end, cam chain side)
    const spr = extrude(gearShape(38, 42, 34, 11, 4, 7, 24), 7, 0.4);
    spr.translate(x, CAM_S, HALF_LEN - 18);
    g.add(mesh(spr, mat("steel"), "cam sprocket"));
  });
  // Cam holder (bearing caps) — billet bridges
  const holder = extrude(roundedRectShape(CAM_SPREAD + 40, 24, 6), 16, 1);
  holder.translate(0, CAM_S + 6, 0);
  const hm = [-2, -1, 0, 1, 2].map((k) => new THREE.Matrix4().makeTranslation(0, 0, k * CYL_PITCH * 0.98));
  g.add(instanced(holder, mat("castAluminium"), hm, "camshaft holders"));
  // Cam chain (on +Z end) as a loop tube
  const camChain = tube(
    [
      [-CAM_SPREAD / 2 - 40, CAM_S, HALF_LEN - 18],
      [0, CAM_S + 44, HALF_LEN - 18],
      [CAM_SPREAD / 2 + 40, CAM_S, HALF_LEN - 18],
      [26, 80, HALF_LEN - 18],
      [14, 4, HALF_LEN - 18],
      [-14, 4, HALF_LEN - 18],
      [-26, 80, HALF_LEN - 18],
      [-CAM_SPREAD / 2 - 40, CAM_S, HALF_LEN - 18],
    ],
    3.2,
    160,
    6,
  );
  g.add(mesh(camChain, mat("steel"), "cam chain"));
  return g;
}

export function buildValveTrain() {
  const g = cylFrame("valve_train");
  // Stack derived from the cam base circle: valve tip sits just under the bucket, bucket under the lobe.
  const tipS = (CAM_S - 15 - (DECK_S + 3)) / Math.cos((11 * Math.PI) / 180) - 18;
  const valveIn = lathe([[0, 0], [15.2, 0], [15.2, 1.2], [6, 5], [2.75, 13], [2.75, tipS - 2], [2.3, tipS], [0, tipS]], 24);
  const valveEx = lathe([[0, 0], [12.6, 0], [12.6, 1.2], [5, 5], [2.75, 12], [2.75, tipS - 2], [2.3, tipS], [0, tipS]], 24);
  const spring = helixGeometry(10.5, 1.6, tipS - 22, 6.5);
  const bucket = lathe([[0, 0], [12.9, 0], [12.9, 18], [11.6, 18], [11.6, 2], [0, 2]], 24);
  const retainer = lathe([[3, 0], [11, 0], [11, 2], [6, 6], [3, 6]], 20);
  const inM: THREE.Matrix4[] = [];
  const exM: THREE.Matrix4[] = [];
  const springM: THREE.Matrix4[] = [];
  const bucketM: THREE.Matrix4[] = [];
  const retM: THREE.Matrix4[] = [];
  const seatY = DECK_S + 3;
  CYL_Z.forEach((cz) => {
    [-1, 1].forEach((side) => {
      const inc = side * (11 * Math.PI) / 180; // valve included angle
      [-13.5, 13.5].forEach((dz) => {
        const x0 = side * 15;
        const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -inc);
        const base = new THREE.Matrix4().compose(new THREE.Vector3(x0, seatY, cz + dz), q, new THREE.Vector3(1, 1, 1));
        (side < 0 ? inM : exM).push(base.clone());
        springM.push(base.clone().multiply(new THREE.Matrix4().makeTranslation(0, 14, 0)));
        retM.push(base.clone().multiply(new THREE.Matrix4().makeTranslation(0, tipS - 8, 0)));
        bucketM.push(base.clone().multiply(new THREE.Matrix4().makeTranslation(0, tipS - 1, 0)));
      });
    });
  });
  g.add(instanced(valveIn, mat("stainless"), inM, "intake valves ×8"));
  g.add(instanced(valveEx, mat("titaniumHeat"), exM, "exhaust valves ×8"));
  g.add(instanced(spring, mat("steel"), springM, "valve springs ×16"));
  g.add(instanced(retainer, mat("steel"), retM, "spring retainers ×16"));
  g.add(instanced(bucket, mat("chrome"), bucketM, "tappet buckets ×16"));
  return g;
}

export function buildCylinderHead() {
  const g = cylFrame("cylinder_head");
  // Side profile of the head (x across, y along axis), extruded along Z
  const profile: [number, number][] = [
    [-96, DECK_S + 2],
    [96, DECK_S + 2],
    [104, DECK_S + 40],
    [92, HEAD_TOP_S],
    [-92, HEAD_TOP_S],
    [-104, DECK_S + 50],
  ];
  const s = new THREE.Shape();
  profile.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  s.closePath();
  // cam tunnels as holes so camshafts read through in section view
  [-1, 1].forEach((side) => {
    const h = new THREE.Path();
    h.absarc((side * CAM_SPREAD) / 2, CAM_S, 15, 0, Math.PI * 2, true);
    s.holes.push(h);
  });
  const head = extrude(s, HALF_LEN * 2, 4);
  g.add(mesh(head, mat("castAluminium"), "head casting"));
  // Exhaust port spigots (front) and intake ports (rear), instanced
  const exPort = lathe([[18, 0], [21, 0], [21, 26], [18, 26]], 28);
  const inPort = lathe([[20, 0], [24, 0], [24, 22], [20, 22]], 28);
  const exM: THREE.Matrix4[] = [];
  const inM: THREE.Matrix4[] = [];
  CYL_Z.forEach((cz) => {
    exM.push(
      new THREE.Matrix4().compose(
        new THREE.Vector3(98, DECK_S + 26, cz),
        new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -Math.PI / 2 - 0.25),
        new THREE.Vector3(1, 1, 1),
      ),
    );
    inM.push(
      new THREE.Matrix4().compose(
        new THREE.Vector3(-88, DECK_S + 62, cz),
        new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), 0.55),
        new THREE.Vector3(1, 1, 1),
      ),
    );
  });
  g.add(instanced(exPort, mat("castAluminium"), exM, "exhaust ports"));
  g.add(instanced(inPort, mat("castAluminium"), inM, "intake ports"));
  // Head bolts M9 ×10 (top)
  const hb = socketBoltGeometry(9, 12);
  const hm: THREE.Matrix4[] = [];
  [-1, 1].forEach((sx) => [-2, -1, 0, 1, 2].forEach((k) => hm.push(new THREE.Matrix4().makeTranslation(sx * 80, HEAD_TOP_S - 6, k * CYL_PITCH))));
  g.add(instanced(hb, mat("zincBolt"), hm, "head bolts"));
  // Head gasket (MLS) with bores
  const gs = roundedRectShape(196, HALF_LEN * 2, 14);
  CYL_Z.forEach((z) => {
    const h = new THREE.Path();
    h.absarc(0, -z, BORE / 2 + 0.5, 0, Math.PI * 2, true);
    gs.holes.push(h);
  });
  g.add(mesh(slab(gs, 1.2, DECK_S + 0.6), mat("stainless"), "head gasket"));
  return g;
}

export function buildSparkPlugs() {
  const g = cylFrame("spark_plugs");
  const plug = lathe(
    [[0, 0], [3, 0], [3, 2], [5, 2], [5, 19], [8, 19], [8, 26], [5.5, 28], [5, 52], [2, 58], [0, 58]],
    16,
  );
  const m = CYL_Z.map((cz) => new THREE.Matrix4().makeTranslation(0, DECK_S + 14, cz));
  g.add(instanced(plug, mat("chrome"), m, "spark plugs ×4"));
  return g;
}

export function buildUpperCrankcase() {
  const root = group("upper_crankcase");
  // Cylinder block (integral with upper case): slab with open bores
  const cyl = cylFrame("cylinder block");
  const s = roundedRectShape(150, HALF_LEN * 2 - 6, 18);
  CYL_Z.forEach((z) => {
    const h = new THREE.Path();
    h.absarc(0, -z, BORE / 2, 0, Math.PI * 2, true);
    s.holes.push(h);
  });
  const blockH = DECK_S - 40;
  cyl.add(mesh(slab(s, blockH, 40 + blockH / 2, 2), mat("engineBlack"), "cylinder block"));
  // Bore liners
  const liner = lathe([[BORE / 2, 0], [BORE / 2 + 2.5, 0], [BORE / 2 + 2.5, blockH], [BORE / 2, blockH]], 48);
  cyl.add(instanced(liner, mat("steel"), CYL_Z.map((z) => new THREE.Matrix4().makeTranslation(0, 40, z)), "sleeves"));
  root.add(cyl);
  // Upper crankcase half: side profile (bike space)
  const [cx, cy] = CRANK;
  const prof: [number, number][] = [
    [cx + 92, cy],
    [cx + 88, cy + 40],
    [cx + 40, cy + 92],
    [MAINSHAFT[0] - 10, MAINSHAFT[1] + 62],
    [MAINSHAFT[0] - 70, MAINSHAFT[1] + 30],
    [COUNTERSHAFT[0] - 70, cy + 6],
    [cx - 40, cy - 2],
  ];
  root.add(mesh(sideSolid(prof, 330, 0, 4), mat("engineBlack"), "upper case half"));
  return root;
}

export function buildPistons() {
  const g = cylFrame("pistons");
  const piston = lathe(
    [
      [0, PISTON_COMP_H + 2.5],
      [BORE / 2 - 8, PISTON_COMP_H + 1.8],
      [BORE / 2 - 0.6, PISTON_COMP_H],
      [BORE / 2 - 0.4, PISTON_COMP_H - 3],
      [BORE / 2 - 1.6, PISTON_COMP_H - 3],
      [BORE / 2 - 1.6, PISTON_COMP_H - 4.2],
      [BORE / 2 - 0.4, PISTON_COMP_H - 4.2],
      [BORE / 2 - 0.4, PISTON_COMP_H - 6.8],
      [BORE / 2 - 1.6, PISTON_COMP_H - 6.8],
      [BORE / 2 - 1.6, PISTON_COMP_H - 8],
      [BORE / 2 - 0.4, PISTON_COMP_H - 8],
      [BORE / 2 - 0.4, PISTON_COMP_H - 10.5],
      [BORE / 2 - 1.8, PISTON_COMP_H - 10.5],
      [BORE / 2 - 1.8, PISTON_COMP_H - 12.5],
      [BORE / 2 - 0.4, PISTON_COMP_H - 12.5],
      [BORE / 2 - 0.5, -12],
      [BORE / 2 - 3, -14],
      [BORE / 2 - 4, -14],
      [BORE / 2 - 4, PISTON_COMP_H - 4],
      [0, PISTON_COMP_H - 4],
    ],
    56,
  );
  const ring = lathe([[BORE / 2 - 2.6, 0], [BORE / 2 - 0.1, 0], [BORE / 2 - 0.1, 0.8], [BORE / 2 - 2.6, 0.8]], 56);
  const pin = latheZ([[5, -26], [8.5, -26], [8.5, 26], [5, 26]], 24);
  const pm: THREE.Matrix4[] = [];
  const rm: THREE.Matrix4[] = [];
  const pinM: THREE.Matrix4[] = [];
  CYL_Z.forEach((z, i) => {
    const s = pistonS(CRANK_PHASE[i]);
    pm.push(new THREE.Matrix4().makeTranslation(0, s, z));
    pinM.push(new THREE.Matrix4().makeTranslation(0, s, z));
    [PISTON_COMP_H - 4.1, PISTON_COMP_H - 7.9, PISTON_COMP_H - 12.4].forEach((ry) => rm.push(new THREE.Matrix4().makeTranslation(0, s + ry, z)));
  });
  g.add(instanced(piston, mat("castAluminium"), pm, "pistons ×4"));
  g.add(instanced(ring, mat("steel"), rm, "piston rings ×12"));
  g.add(instanced(pin, mat("chrome"), pinM, "piston pins ×4"));
  return g;
}

export function buildConrods() {
  const g = cylFrame("conrods");
  const len = CONROD_LEN;
  const s = new THREE.Shape();
  // outline: big end (r 25) → tapered beam → small end (r 12)
  s.moveTo(12, len);
  s.absarc(0, len, 12, 0, Math.PI, false);
  s.lineTo(-8, len - 20);
  s.lineTo(-19, 16);
  s.absarc(0, 0, 25, Math.PI * 0.72, Math.PI * 2.28, false);
  s.lineTo(8, len - 20);
  s.closePath();
  const big = new THREE.Path();
  big.absarc(0, 0, 17.5, 0, Math.PI * 2, true);
  const small = new THREE.Path();
  small.absarc(0, len, 8.6, 0, Math.PI * 2, true);
  s.holes.push(big, small);
  const rod = extrude(s, 17, 0.8);
  // I-beam relief pockets
  const pocket = extrude(smoothShape([[-5, 26], [5, 26], [4, len - 24], [-4, len - 24]]), 19, 0);
  const geo = mergeSimple([rod, pocket]);
  const m: THREE.Matrix4[] = [];
  CYL_Z.forEach((z, i) => {
    const ph = CRANK_PHASE[i];
    const pinX = R * Math.sin(ph);
    const pinY = R * Math.cos(ph);
    const sPin = pistonS(ph);
    const ang = Math.atan2(pinX, sPin - pinY);
    m.push(new THREE.Matrix4().makeTranslation(pinX, pinY, z).multiply(new THREE.Matrix4().makeRotationZ(ang)));
  });
  g.add(instanced(geo, mat("forgedSteel"), m, "connecting rods ×4"));
  const bolt = socketBoltGeometry(7, 30);
  const bm: THREE.Matrix4[] = [];
  m.forEach((base) => [-20, 20].forEach((dx) => bm.push(base.clone().multiply(new THREE.Matrix4().makeTranslation(dx, -26, 0).multiply(new THREE.Matrix4().makeRotationZ(Math.PI))))));
  g.add(instanced(bolt, mat("steel"), bm, "conrod bolts ×8"));
  // shells (bearing inserts)
  const shell = latheZ([[17.5, -8.5], [18.6, -8.5], [18.6, 8.5], [17.5, 8.5]], 32);
  g.add(instanced(shell, mat("copper"), m, "big-end shells"));
  return g;
}

export function buildCrankshaft() {
  const g = cylFrame("crankshaft");
  const mainR = 16;
  const pinR = 17.5;
  // mains + nose / tail
  const zMin = CYL_Z[0] - CYL_PITCH / 2 - 60;
  const zMax = CYL_Z[3] + CYL_PITCH / 2 + 42;
  const shaft = latheZ(
    [
      [0, zMin],
      [9, zMin],
      [14, zMin + 30],
      [mainR, zMin + 32],
      [mainR, zMax - 10],
      [11, zMax - 10],
      [11, zMax],
      [0, zMax],
    ],
    40,
  );
  g.add(mesh(shaft, mat("forgedSteel"), "main journals"));
  // Webs (16 for inline-4, merged into 8 instanced pairs)
  const web = new THREE.Shape();
  web.absarc(0, 0, 52, Math.PI * 1.15, Math.PI * 1.85, false); // counterweight (opposite pin)
  web.lineTo(Math.cos(Math.PI * 1.85) * 20, Math.sin(Math.PI * 1.85) * 20);
  web.absarc(0, R, pinR + 6, -0.3, Math.PI + 0.3, false);
  web.closePath();
  const webGeo = extrude(web, 13, 1.2);
  const pinGeo = latheZ([[0, -9.5], [pinR, -9.5], [pinR, 9.5], [0, 9.5]], 32);
  const wm: THREE.Matrix4[] = [];
  const pm: THREE.Matrix4[] = [];
  CYL_Z.forEach((z, i) => {
    const rot = new THREE.Matrix4().makeRotationZ(-CRANK_PHASE[i]);
    [-1, 1].forEach((s) => wm.push(new THREE.Matrix4().makeTranslation(0, 0, z + s * 16.5).multiply(rot)));
    pm.push(new THREE.Matrix4().makeTranslation(R * Math.sin(CRANK_PHASE[i]), R * Math.cos(CRANK_PHASE[i]), z));
  });
  g.add(instanced(webGeo, mat("forgedSteel"), wm, "crank webs ×8"));
  g.add(instanced(pinGeo, mat("chrome"), pm, "crankpins ×4"));
  // timing sprocket (cam chain drive) on +Z end
  const ts = extrude(gearShape(19, 23, 17, 10), 8, 0.3);
  ts.translate(0, 0, HALF_LEN - 18);
  g.add(mesh(ts, mat("steel"), "timing sprocket 17T"));
  // primary drive gear
  const pr = primaryRadii();
  const pg = extrude(gearShape(pr.drive - 3, pr.drive + 1.5, Math.round(pr.drive), 12), 14, 0.4);
  pg.translate(0, 0, PRIMARY_Z);
  g.add(mesh(pg, mat("steel"), "primary drive gear"));
  return g;
}

export function buildLowerCrankcase() {
  const [cx, cy] = CRANK;
  const prof: [number, number][] = [
    [cx + 92, cy],
    [cx - 40, cy + 2],
    [COUNTERSHAFT[0] - 70, cy + 4],
    [COUNTERSHAFT[0] - 60, cy - 70],
    [cx - 30, cy - 120],
    [cx + 70, cy - 120],
    [cx + 96, cy - 60],
  ];
  const g = group("lower_crankcase", mesh(sideSolid(prof, 330, 0, 4), mat("engineBlack"), "lower case half"));
  // case bolts M8 from underneath ×10
  const b = hexBoltGeometry(8, 40);
  const m: THREE.Matrix4[] = [];
  [-1, 1].forEach((sz) =>
    [cx + 60, cx + 10, cx - 40, COUNTERSHAFT[0] - 10, COUNTERSHAFT[0] - 50].forEach((x) =>
      m.push(new THREE.Matrix4().makeTranslation(x, cy - 118, sz * 150).multiply(new THREE.Matrix4().makeRotationX(Math.PI))),
    ),
  );
  g.add(instanced(b, mat("zincBolt"), m, "crankcase bolts M8"));
  return g;
}

export function buildOilPan() {
  const [cx, cy] = CRANK;
  const prof: [number, number][] = [
    [cx + 72, cy - 118],
    [cx - 32, cy - 118],
    [cx - 22, cy - 168],
    [cx + 40, cy - 176],
    [cx + 66, cy - 150],
  ];
  const g = group("oil_pan", mesh(sideSolid(prof, 250, 0, 3), mat("castAluminium"), "oil pan"));
  // cooling fins
  const fin = extrude(roundedRectShape(90, 3, 1.4), 240, 0);
  const fm = [0, 1, 2, 3, 4].map((k) => new THREE.Matrix4().makeTranslation(cx + 18, cy - 134 - k * 8, 0));
  g.add(instanced(fin, mat("castAluminium"), fm, "pan fins"));
  // oil filter cartridge — front, pointing forward/down
  const filt = lathe(
    [[0, 0], [30, 0], [33, 3], [33, 58], [31, 62], [26, 64], [0, 64]],
    40,
  );
  const ribs = lathe([[33, 50], [34.4, 51], [34.4, 62], [33, 63]], 40);
  const fg = mergeSimple([filt, ribs]);
  fg.applyMatrix4(new THREE.Matrix4().makeRotationZ(-Math.PI / 2 - 0.5));
  fg.translate(cx + 84, cy - 98, 30);
  g.add(mesh(fg, mat("engineBlack"), "oil filter"));
  // drain bolt
  const db = hexBoltGeometry(12, 14);
  db.applyMatrix4(new THREE.Matrix4().makeRotationX(Math.PI));
  db.translate(cx + 20, cy - 177, -30);
  g.add(mesh(db, mat("zincBolt"), "drain bolt"));
  return g;
}

export function buildOilPump() {
  const [cx, cy] = CRANK;
  const g = group("oil_pump");
  const housing = latheZ([[0, -30], [32, -30], [34, -26], [34, 26], [32, 30], [0, 30]], 40);
  housing.translate(cx - 10, cy - 78, 40);
  g.add(mesh(housing, mat("castAluminium"), "oil pump body"));
  const rotor = extrude(gearShape(16, 20, 5, 5), 12, 0.3);
  rotor.translate(cx - 10, cy - 78, 72);
  g.add(mesh(rotor, mat("steel"), "inner rotor"));
  const strainer = lathe([[0, 0], [30, 0], [26, 10], [8, 18], [8, 40], [0, 40]], 32);
  strainer.translate(cx + 10, cy - 168, 0);
  g.add(mesh(strainer, mat("plasticBlack"), "oil strainer"));
  return g;
}

export function buildWaterPump() {
  const [cx, cy] = CRANK;
  const g = group("water_pump");
  const body = latheZ([[0, 0], [40, 0], [42, -6], [38, -26], [20, -34], [0, -34]], 40);
  body.translate(cx - 26, cy - 66, -170);
  g.add(mesh(body, mat("castAluminium"), "pump cover"));
  const impeller = extrude(gearShape(8, 30, 8, 4), 6, 0.2);
  impeller.translate(cx - 26, cy - 66, -166);
  g.add(mesh(impeller, mat("steel"), "impeller"));
  const outlet = tube([[cx - 26, cy - 66, -190], [cx + 20, cy - 40, -200], [cx + 80, cy + 10, -170]], 11, 32, 14);
  g.add(mesh(outlet, mat("castAluminium"), "outlet spigot"));
  return g;
}

export function buildRightCrankcaseCover() {
  const g = group("right_crankcase_cover");
  const z0 = PRIMARY_Z + 50;
  const dome = latheZ(
    [[0, 34], [30, 34], [80, 30], [100, 18], [104, 0], [0, 0]],
    64,
  );
  dome.translate(MAINSHAFT[0], MAINSHAFT[1] - 6, z0);
  g.add(mesh(dome, mat("magnesiumCover"), "clutch cover"));
  const ring = latheZ([[102, -4], [108, -4], [108, 4], [102, 4]], 64);
  ring.translate(MAINSHAFT[0], MAINSHAFT[1] - 6, z0);
  g.add(mesh(ring, mat("magnesiumCover"), "cover flange"));
  const b = hexBoltGeometry(6, 30);
  const m: THREE.Matrix4[] = [];
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2;
    m.push(
      new THREE.Matrix4()
        .makeTranslation(MAINSHAFT[0] + Math.cos(a) * 105, MAINSHAFT[1] - 6 + Math.sin(a) * 105, z0 + 6)
        .multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)),
    );
  }
  g.add(instanced(b, mat("zincBolt"), m, "cover bolts M6 ×11"));
  return g;
}

export function buildClutchPack() {
  const g = group("clutch_pack");
  const [x, y] = MAINSHAFT;
  const zc = PRIMARY_Z + 32;
  const basket = latheZ([[0, -26], [68, -26], [70, -24], [70, 24], [66, 24], [66, -20], [20, -20], [20, -26]], 64);
  basket.translate(x, y, zc);
  g.add(mesh(basket, mat("castAluminium"), "clutch outer (basket)"));
  const pr = primaryRadii();
  const drivenGear = extrude(gearShape(pr.driven - 3, pr.driven + 1.5, Math.round(pr.driven), 40, 6, 12, pr.driven * 0.62), 10, 0.3);
  drivenGear.translate(x, y, PRIMARY_Z);
  g.add(mesh(drivenGear, mat("steel"), "primary driven gear"));
  // friction discs (tabs outward) & steel plates (tabs inward)
  const fr = new THREE.Shape();
  fr.absarc(0, 0, 64, 0, Math.PI * 2, false);
  const frHole = new THREE.Path();
  frHole.absarc(0, 0, 46, 0, Math.PI * 2, true);
  fr.holes.push(frHole);
  const friction = extrude(fr, 3, 0);
  const steel = extrude(gearShape(44, 47, 40, 0), 2, 0);
  const steelRing = new THREE.Shape();
  steelRing.absarc(0, 0, 63, 0, Math.PI * 2, false);
  const sh = new THREE.Path();
  sh.absarc(0, 0, 46, 0, Math.PI * 2, true);
  steelRing.holes.push(sh);
  const steelPlate = mergeSimple([steel, extrude(steelRing, 2, 0)]);
  const fm: THREE.Matrix4[] = [];
  const sm: THREE.Matrix4[] = [];
  for (let i = 0; i < 9; i++) fm.push(new THREE.Matrix4().makeTranslation(x, y, zc - 18 + i * 4.6));
  for (let i = 0; i < 8; i++) sm.push(new THREE.Matrix4().makeTranslation(x, y, zc - 15.7 + i * 4.6));
  g.add(instanced(friction, mat("carbonFilter"), fm, "friction discs ×9"));
  g.add(instanced(steelPlate, mat("steel"), sm, "clutch plates ×8"));
  const pressure = latheZ([[10, 0], [62, 0], [62, 6], [30, 10], [10, 10]], 48);
  pressure.translate(x, y, zc + 24);
  g.add(mesh(pressure, mat("castAluminium"), "pressure plate"));
  const spring = helixGeometry(7, 1.8, 32, 5);
  spring.rotateX(Math.PI / 2);
  const springM: THREE.Matrix4[] = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    springM.push(new THREE.Matrix4().makeTranslation(x + Math.cos(a) * 32, y + Math.sin(a) * 32, zc + 4));
  }
  g.add(instanced(spring, mat("steel"), springM, "clutch springs ×5"));
  return g;
}

export function buildGeneratorCover() {
  const g = group("generator_cover");
  const dome = latheZ([[0, -42], [26, -42], [58, -36], [70, -20], [72, 0], [0, 0]], 56);
  dome.translate(CRANK[0], CRANK[1], -170);
  g.add(mesh(dome, mat("magnesiumCover"), "ACG cover"));
  const b = hexBoltGeometry(6, 30);
  const m: THREE.Matrix4[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    m.push(
      new THREE.Matrix4()
        .makeTranslation(CRANK[0] + Math.cos(a) * 74, CRANK[1] + Math.sin(a) * 74, -175)
        .multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2)),
    );
  }
  g.add(instanced(b, mat("zincBolt"), m, "cover bolts M6 ×8"));
  return g;
}

export function buildGenerator() {
  const g = group("generator");
  const rotor = latheZ([[18, 0], [60, 0], [62, -2], [62, -30], [56, -30], [56, -4], [18, -4]], 64);
  rotor.translate(CRANK[0], CRANK[1], -166);
  g.add(mesh(rotor, mat("steel"), "flywheel rotor"));
  const stator = extrude(gearShape(30, 52, 18, 16), 20, 0.4);
  stator.translate(CRANK[0], CRANK[1], -190);
  g.add(mesh(stator, mat("steel"), "stator core"));
  const coil = latheX([[0, -9], [6, -9], [6, 9], [0, 9]], 10); // axis radial after Rz(a)
  const cm: THREE.Matrix4[] = [];
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + Math.PI / 18;
    cm.push(
      new THREE.Matrix4()
        .makeTranslation(CRANK[0] + Math.cos(a) * 42, CRANK[1] + Math.sin(a) * 42, -190)
        .multiply(new THREE.Matrix4().makeRotationZ(a))
        .multiply(new THREE.Matrix4().makeScale(0.9, 1, 1)),
    );
  }
  g.add(instanced(coil, mat("copper"), cm, "stator windings ×18"));
  return g;
}

export function buildStarterMotor() {
  const g = group("starter_motor");
  const body = latheZ(
    [[0, -60], [12, -60], [12, -54], [26, -52], [27, -46], [27, 40], [24, 46], [10, 50], [0, 50]],
    40,
  );
  body.translate(MAINSHAFT[0] + 24, MAINSHAFT[1] + 74, -60);
  g.add(mesh(body, mat("engineBlack"), "starter motor"));
  const term = lathe([[0, 0], [5, 0], [5, 10], [3, 12], [0, 12]], 12);
  term.translate(MAINSHAFT[0] + 24, MAINSHAFT[1] + 101, -60);
  g.add(mesh(term, mat("copper"), "terminal"));
  return g;
}

function shaftWithGears(name: string, at: V3, radii: number[], widths: number[], z0: number, mt: THREE.Material) {
  const g = group(name);
  const shaft = latheZ([[0, -150], [12, -150], [12, 150], [0, 150]], 32);
  shaft.translate(at[0], at[1], 0);
  g.add(mesh(shaft, mat("forgedSteel"), "shaft"));
  let z = z0;
  radii.forEach((r, i) => {
    const teeth = Math.max(14, Math.round((2 * r) / 2.6));
    const gear = extrude(gearShape(r - 3, r + 1.5, teeth, 12, r > 32 ? 4 : 0, 5, r * 0.6), widths[i], 0.5);
    gear.translate(at[0], at[1], z);
    g.add(mesh(gear, mt, `gear ${i + 1}`));
    z += widths[i] + 6;
  });
  return g;
}

/** Gear pair radii from the verified ratios and the (estimated) shaft centre distance. */
function gearRadii() {
  const a = Math.hypot(MAINSHAFT[0] - COUNTERSHAFT[0], MAINSHAFT[1] - COUNTERSHAFT[1]);
  return PC40_SPECS.transmission.gearRatios.map((ratio) => {
    const rm = a / (1 + ratio);
    return { main: rm, counter: a - rm };
  });
}

export function buildMainshaft() {
  const r = gearRadii();
  const order = [0, 4, 2, 3, 5, 1];
  return shaftWithGears("mainshaft", MAINSHAFT, order.map((i) => r[i].main), [14, 12, 13, 13, 12, 13], -112, mat("steel"));
}

export function buildCountershaft() {
  const r = gearRadii();
  const order = [0, 4, 2, 3, 5, 1];
  const g = shaftWithGears("countershaft", COUNTERSHAFT, order.map((i) => r[i].counter), [14, 12, 13, 13, 12, 13], -112, mat("forgedSteel"));
  // output spline stub towards the chain line
  const stub = latheZ([[0, CHAIN_Z - 14], [13, CHAIN_Z - 14], [13, -150], [0, -150]], 24);
  stub.translate(COUNTERSHAFT[0], COUNTERSHAFT[1], 0);
  g.add(mesh(stub, mat("forgedSteel"), "output spline"));
  return g;
}

export function buildShiftDrum() {
  const g = group("shift_drum");
  const at: V3 = [MAINSHAFT[0] - 40, MAINSHAFT[1] - 58, 0];
  const drum = latheZ(
    [[0, -95], [8, -95], [8, -86], [21, -84], [21, -54], [18, -52], [18, -46], [21, -44], [21, -4], [18, -2], [18, 4], [21, 6], [21, 46], [18, 48], [18, 54], [21, 56], [21, 86], [8, 88], [8, 96], [0, 96]],
    40,
  );
  drum.translate(...at);
  g.add(mesh(drum, mat("steel"), "shift drum"));
  const fork = new THREE.Shape();
  fork.moveTo(-8, 0);
  fork.lineTo(8, 0);
  fork.lineTo(10, 26);
  fork.absarc(0, 46, 22, -Math.PI * 0.15, Math.PI * 1.15, false);
  fork.lineTo(-10, 26);
  fork.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, 46, 16, 0, Math.PI * 2, true);
  fork.holes.push(hole);
  const fg = extrude(fork, 5, 0.4);
  const fm = [-50, 0, 50].map((z, i) =>
    new THREE.Matrix4()
      .makeTranslation(at[0], at[1], z)
      .multiply(new THREE.Matrix4().makeRotationZ(i === 1 ? -0.6 : 0.9)),
  );
  g.add(instanced(fg, mat("forgedSteel"), fm, "shift forks ×3"));
  return g;
}
