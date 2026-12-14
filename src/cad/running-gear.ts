/**
 * Wheels, tyres, axles, brakes, sprockets and the #525 chain.
 */
import * as THREE from "three";
import {
  FRONT_AXLE, REAR_AXLE, FRONT_TYRE, REAR_TYRE, FRONT_R, REAR_R, FRONT_DISC, REAR_DISC, FORK, COUNTERSHAFT,
  CHAIN_Z, FRONT_SPROCKET_T, REAR_SPROCKET_T, sprocketPitchR, CHAIN_PITCH, forkPoint, AXLE_S, STEER_U, SWINGARM_PIVOT,
} from "./layout";
import { mat } from "./materials";
import {
  latheZ, extrude, smoothShape, mesh, instanced, group, hexBoltGeometry, socketBoltGeometry, mergeSimple, lathe, tube,
  roundedRectShape, type V3,
} from "./util";
import { rotorShape, annularSector, sprocketShape } from "./shapes";

// ---- Tyres ----------------------------------------------------------------
function tyreProfile(width: number, sidewall: number, rimR: number): [number, number][] {
  // (radius, z) half-profile mirrored; crown radius slightly less than half width for a sport profile
  const pts: [number, number][] = [];
  const hw = width / 2;
  const outer = rimR + sidewall;
  const n = 28;
  pts.push([rimR + 2, -hw * 0.72]);
  pts.push([rimR + 14, -hw * 0.95]);
  for (let i = 0; i <= n; i++) {
    const t = -Math.PI / 2 + (i / n) * Math.PI;
    const z = Math.sin(t) * hw;
    const r = outer - (1 - Math.cos(t)) * sidewall * 0.62;
    pts.push([r, z]);
  }
  pts.push([rimR + 14, hw * 0.95]);
  pts.push([rimR + 2, hw * 0.72]);
  return pts;
}

function buildTyre(name: string, axle: V3, t: typeof FRONT_TYRE, outerR: number) {
  const prof = tyreProfile(t.width, outerR - t.rimR, t.rimR).map(([r, z]) => [r, z] as [number, number]);
  const g = latheZ(prof, 120);
  g.translate(...axle);
  const grp = group(name, mesh(g, mat("rubber"), "carcass"));
  // Tread sipes: instanced swept grooves (shallow dark blades)
  const sipe = extrude(smoothShape([[0, 0], [t.width * 0.28, 2], [t.width * 0.3, 5], [0, 3]]), 1.4, 0);
  const sm: THREE.Matrix4[] = [];
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    [-1, 1].forEach((side) => {
      const m = new THREE.Matrix4()
        .makeTranslation(...axle)
        .multiply(new THREE.Matrix4().makeRotationZ(a + side * 0.04))
        .multiply(new THREE.Matrix4().makeTranslation(0, outerR - 2.5, side * 6))
        .multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2))
        .multiply(new THREE.Matrix4().makeRotationZ(side > 0 ? 0.35 : Math.PI - 0.35));
      sm.push(m);
    });
  }
  grp.add(instanced(sipe, mat("plasticBlack"), sm, "tread grooves"));
  return grp;
}

export const buildFrontTyre = () => buildTyre("front_tyre", FRONT_AXLE, FRONT_TYRE, FRONT_R);
export const buildRearTyre = () => buildTyre("rear_tyre", REAR_AXLE, REAR_TYRE, REAR_R);

// ---- Wheels -----------------------------------------------------------------
function buildWheel(name: string, axle: V3, rimR: number, rimW: number, hubW: number, spokes: number) {
  const g = group(name);
  const hw = rimW / 2;
  const rim = latheZ(
    [
      [rimR - 4, -hw - 6],
      [rimR + 12, -hw - 6],
      [rimR + 12, -hw - 1],
      [rimR + 2, -hw + 3],
      [rimR - 2, -hw + 12],
      [rimR - 3, hw - 12],
      [rimR + 2, hw - 3],
      [rimR + 12, hw + 1],
      [rimR + 12, hw + 6],
      [rimR - 4, hw + 6],
      [rimR - 12, hw - 6],
      [rimR - 14, 0],
      [rimR - 12, -hw + 6],
    ],
    120,
  );
  rim.translate(...axle);
  g.add(mesh(rim, mat("wheelPaint"), "rim"));
  const hub = latheZ([[16, -hubW / 2], [42, -hubW / 2], [48, -hubW / 2 + 12], [48, hubW / 2 - 12], [42, hubW / 2], [16, hubW / 2]], 48);
  hub.translate(...axle);
  g.add(mesh(hub, mat("wheelPaint"), "hub"));
  // Split spokes: tapered blades from hub to rim
  const spokeShape = smoothShape([[44, -9], [rimR - 70, -7], [rimR - 14, -11], [rimR - 14, 11], [rimR - 70, 7], [44, 9]]);
  const spoke = extrude(spokeShape, 18, 3);
  const sm: THREE.Matrix4[] = [];
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2;
    sm.push(new THREE.Matrix4().makeTranslation(...axle).multiply(new THREE.Matrix4().makeRotationZ(a)));
  }
  g.add(instanced(spoke, mat("wheelPaint"), sm, `spokes ×${spokes}`));
  // Valve stem
  const valve = lathe([[0, 0], [4, 0], [4, 28], [3, 34], [0, 34]], 12);
  valve.rotateZ(Math.PI * 0.85);
  valve.translate(axle[0] + Math.cos(Math.PI * 0.35) * (rimR - 10), axle[1] + Math.sin(Math.PI * 0.35) * (rimR - 10), axle[2]);
  g.add(mesh(valve, mat("rubber"), "valve stem"));
  // Wheel bearings
  const brg = latheZ([[10, -8], [21, -8], [21, 8], [10, 8]], 32);
  g.add(instanced(brg, mat("steel"), [-1, 1].map((s) => new THREE.Matrix4().makeTranslation(axle[0], axle[1], s * (hubW / 2 - 10))), "bearings"));
  return g;
}

export const buildFrontWheel = () => buildWheel("front_wheel", FRONT_AXLE, FRONT_TYRE.rimR, FRONT_TYRE.rimWidth, 150, 6);
export const buildRearWheel = () => {
  const g = buildWheel("rear_wheel", REAR_AXLE, REAR_TYRE.rimR, REAR_TYRE.rimWidth, 190, 6);
  // cush drive hub (left side)
  const cush = latheZ([[30, 0], [92, 0], [92, 30], [30, 30]], 48);
  cush.translate(REAR_AXLE[0], REAR_AXLE[1], CHAIN_Z + 10);
  g.add(mesh(cush, mat("castAluminium"), "cush-drive flange"));
  return g;
};

// ---- Axles -----------------------------------------------------------------
export function buildFrontAxle() {
  const g = group("front_axle");
  const a = latheZ([[8, -FORK.halfSpacing - 22], [12.5, -FORK.halfSpacing - 22], [12.5, FORK.halfSpacing + 22], [8, FORK.halfSpacing + 22]], 32);
  a.translate(FRONT_AXLE[0], FRONT_AXLE[1], 0);
  g.add(mesh(a, mat("steel"), "axle Ø25"));
  const bolt = hexBoltGeometry(16, 20);
  bolt.applyMatrix4(new THREE.Matrix4().makeRotationX(Math.PI / 2));
  bolt.translate(FRONT_AXLE[0], FRONT_AXLE[1], FORK.halfSpacing + 30);
  g.add(mesh(bolt, mat("zincBolt"), "axle bolt (59 N·m)"));
  const collar = latheZ([[12.6, -14], [20, -14], [20, 14], [12.6, 14]], 32);
  g.add(instanced(collar, mat("billetAluminium"), [-1, 1].map((s) => new THREE.Matrix4().makeTranslation(FRONT_AXLE[0], FRONT_AXLE[1], s * (FORK.halfSpacing - 40))), "side collars"));
  return g;
}

export function buildRearAxle() {
  const g = group("rear_axle");
  const a = latheZ([[0, -160], [13, -160], [13, 160], [0, 160]], 32);
  a.translate(REAR_AXLE[0], REAR_AXLE[1], 0);
  g.add(mesh(a, mat("steel"), "axle"));
  const nut = hexBoltGeometry(22, 1, true);
  nut.applyMatrix4(new THREE.Matrix4().makeRotationX(Math.PI / 2));
  nut.translate(REAR_AXLE[0], REAR_AXLE[1], 150);
  g.add(mesh(nut, mat("zincBolt"), "axle nut (113 N·m)"));
  const head = hexBoltGeometry(22, 1);
  head.applyMatrix4(new THREE.Matrix4().makeRotationX(-Math.PI / 2));
  head.translate(REAR_AXLE[0], REAR_AXLE[1], -150);
  g.add(mesh(head, mat("zincBolt"), "axle head"));
  return g;
}

// ---- Brakes ----------------------------------------------------------------
function discAssembly(name: string, axle: V3, r: number, t: number, z: number, bobbins: number, floating: boolean) {
  const g = group(name);
  const ring = extrude(rotorShape(r, r - 34, [r - 12, r - 24], 30, 2.6, bobbins, 5), t, 0);
  ring.translate(axle[0], axle[1], z);
  g.add(mesh(ring, mat("stainless"), "rotor ring"));
  // Carrier (spider)
  const carrier = new THREE.Shape();
  const n = bobbins * 2;
  for (let i = 0; i <= n * 8; i++) {
    const a = (i / (n * 8)) * Math.PI * 2;
    const k = (Math.cos(a * bobbins) + 1) / 2;
    const rr = 58 + (r - 34 - 58 + 2) * Math.pow(k, 3);
    const x = Math.cos(a) * rr;
    const y = Math.sin(a) * rr;
    i ? carrier.lineTo(x, y) : carrier.moveTo(x, y);
  }
  const bore = new THREE.Path();
  bore.absarc(0, 0, 33, 0, Math.PI * 2, true);
  carrier.holes.push(bore);
  for (let i = 0; i < 5; i++) {
    const h = new THREE.Path();
    const a = (i / 5) * Math.PI * 2 + 0.3;
    h.absarc(Math.cos(a) * 46, Math.sin(a) * 46, 4.3, 0, Math.PI * 2, true);
    carrier.holes.push(h);
  }
  const car = extrude(carrier, t + 1, 0.4);
  car.translate(axle[0], axle[1], z);
  g.add(mesh(car, mat(floating ? "castAluminium" : "stainless"), "carrier"));
  if (floating) {
    const bob = latheZ([[0, -t / 2 - 1.5], [7, -t / 2 - 1.5], [7, -t / 2], [5, -t / 2], [5, t / 2], [7, t / 2], [7, t / 2 + 1.5], [0, t / 2 + 1.5]], 20);
    const bm: THREE.Matrix4[] = [];
    for (let i = 0; i < bobbins; i++) {
      const a = (i / bobbins) * Math.PI * 2;
      bm.push(new THREE.Matrix4().makeTranslation(axle[0] + Math.cos(a) * (r - 34), axle[1] + Math.sin(a) * (r - 34), z));
    }
    g.add(instanced(bob, mat("chrome"), bm, `floating bobbins ×${bobbins}`));
  }
  const db = socketBoltGeometry(8, 14);
  db.rotateX(z > 0 ? Math.PI / 2 : -Math.PI / 2);
  const dm: THREE.Matrix4[] = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    dm.push(new THREE.Matrix4().makeTranslation(axle[0] + Math.cos(a) * 46, axle[1] + Math.sin(a) * 46, z + Math.sign(z) * (t / 2 + 1)));
  }
  g.add(instanced(db, mat("zincBolt"), dm, "disc bolts ×5"));
  return g;
}

export const buildFrontDiscL = () => discAssembly("front_disc_l", FRONT_AXLE, FRONT_DISC.r, FRONT_DISC.t, -FRONT_DISC.z, 10, true);
export const buildFrontDiscR = () => discAssembly("front_disc_r", FRONT_AXLE, FRONT_DISC.r, FRONT_DISC.t, FRONT_DISC.z, 10, true);
export const buildRearDisc = () => discAssembly("rear_disc", REAR_AXLE, REAR_DISC.r, REAR_DISC.t, REAR_DISC.z, 6, false);

/** Angle (rad) of the fork's rearward direction around the axle, for caliper placement. */
const caliperCentreAngle = Math.atan2(STEER_U[1], STEER_U[0]) + 0.7; // behind the fork leg

function radialCaliper(name: string, side: 1 | -1) {
  const g = group(name);
  const z = side * FRONT_DISC.z;
  const a0 = caliperCentreAngle - 0.42;
  const a1 = a0 + 0.84;
  const body = extrude(annularSector(FRONT_DISC.r - 44, FRONT_DISC.r + 14, a0, a1, 24), 44, 4);
  body.translate(FRONT_AXLE[0], FRONT_AXLE[1], z);
  g.add(mesh(body, mat("redCaliper"), "monoblock body"));
  // pistons ×4 (2 per side)
  const pis = latheZ([[0, 0], [16, 0], [16, 14], [0, 14]], 28);
  const pm: THREE.Matrix4[] = [];
  [-1, 1].forEach((s) =>
    [0.3, 0.7].forEach((f) => {
      const a = a0 + (a1 - a0) * f;
      pm.push(
        new THREE.Matrix4().makeTranslation(
          FRONT_AXLE[0] + Math.cos(a) * (FRONT_DISC.r - 16),
          FRONT_AXLE[1] + Math.sin(a) * (FRONT_DISC.r - 16),
          z + s * (FRONT_DISC.t / 2 + 6) - (s < 0 ? 14 : 0),
        ),
      );
    }),
  );
  g.add(instanced(pis, mat("chrome"), pm, "pistons ×4"));
  // Pads
  const pad = extrude(annularSector(FRONT_DISC.r - 34, FRONT_DISC.r - 2, a0 + 0.06, a1 - 0.06, 16), 5, 0.4);
  const padM = [-1, 1].map((s) => new THREE.Matrix4().makeTranslation(FRONT_AXLE[0], FRONT_AXLE[1], z + s * (FRONT_DISC.t / 2 + 2.6)));
  g.add(instanced(pad, mat("engineBlack"), padM, "pads"));
  // Radial mounting bolts M10 ×2 (45 N·m)
  const mb = socketBoltGeometry(10, 40);
  const mm = [a0 + 0.08, a1 - 0.08].map((a) =>
    new THREE.Matrix4()
      .makeTranslation(FRONT_AXLE[0] + Math.cos(a) * (FRONT_DISC.r + 50), FRONT_AXLE[1] + Math.sin(a) * (FRONT_DISC.r + 50), z + side * 4)
      .multiply(new THREE.Matrix4().makeRotationZ(a - Math.PI / 2)),
  );
  g.add(instanced(mb, mat("zincBolt"), mm, "radial mount bolts M10"));
  return g;
}

export const buildFrontCaliperL = () => radialCaliper("front_caliper_l", -1);
export const buildFrontCaliperR = () => radialCaliper("front_caliper_r", 1);

export function buildRearCaliper() {
  const g = group("rear_caliper");
  const a0 = Math.PI * 1.08;
  const a1 = a0 + 0.62;
  const body = extrude(annularSector(REAR_DISC.r - 36, REAR_DISC.r + 10, a0, a1, 18), 40, 3);
  body.translate(REAR_AXLE[0], REAR_AXLE[1], REAR_DISC.z + 4);
  g.add(mesh(body, mat("redCaliper"), "caliper body (1-pot)"));
  const bracket = extrude(smoothShape([[0, -20], [120, -30], [130, 16], [0, 22]]), 8, 1);
  bracket.translate(REAR_AXLE[0], REAR_AXLE[1] - 8, REAR_DISC.z + 26);
  g.add(mesh(bracket, mat("castAluminium"), "caliper bracket"));
  const pis = latheZ([[0, 0], [19, 0], [19, 16], [0, 16]], 28);
  const a = (a0 + a1) / 2;
  pis.translate(REAR_AXLE[0] + Math.cos(a) * (REAR_DISC.r - 14), REAR_AXLE[1] + Math.sin(a) * (REAR_DISC.r - 14), REAR_DISC.z + 6);
  g.add(mesh(pis, mat("chrome"), "piston Ø38"));
  return g;
}

export function buildFrontMaster() {
  const g = group("front_master");
  const [x, y] = forkPoint(FORK.bottomBridgeS + 130);
  const body = latheZ([[0, 0], [12, 0], [12, 60], [9, 66], [0, 66]], 24);
  body.translate(x - 28, y + 18, FORK.halfSpacing + 50);
  g.add(mesh(body, mat("castAluminium"), "radial master cylinder"));
  const res = lathe([[0, 0], [16, 0], [17, 4], [17, 46], [14, 50], [0, 50]], 28);
  res.translate(x - 10, y + 50, FORK.halfSpacing + 76);
  g.add(mesh(res, mat("coolant"), "reservoir"));
  const hose = tube([[x - 28, y + 18, FORK.halfSpacing + 60], [x + 60, y - 60, FORK.halfSpacing + 40], [x + 40, y - 300, FORK.halfSpacing + 20], [FRONT_AXLE[0] - 60, FRONT_AXLE[1] + 140, FRONT_DISC.z + 30]], 4.5, 60, 8);
  g.add(mesh(hose, mat("hose"), "brake hose"));
  return g;
}

export function buildRearMaster() {
  const g = group("rear_master");
  const body = latheZ([[0, 0], [9, 0], [9, 48], [0, 48]], 20);
  body.rotateX(Math.PI / 2);
  body.translate(-210, 300, 195);
  g.add(mesh(body, mat("castAluminium"), "rear master cylinder"));
  const res = lathe([[0, 0], [14, 0], [14, 44], [0, 44]], 24);
  res.translate(-300, 470, 140);
  g.add(mesh(res, mat("coolant"), "rear reservoir"));
  const hose = tube([[-210, 300, 190], [-400, 290, 160], [REAR_AXLE[0] + 160, REAR_AXLE[1] - 40, REAR_DISC.z + 30]], 4, 30, 8);
  g.add(mesh(hose, mat("hose"), "rear brake hose"));
  return g;
}

// ---- Drivetrain --------------------------------------------------------------
export function buildFrontSprocket() {
  const g = group("front_sprocket");
  const pr = sprocketPitchR(FRONT_SPROCKET_T);
  const s = extrude(sprocketShape(FRONT_SPROCKET_T, pr, 13), 7.5, 0.3);
  s.translate(COUNTERSHAFT[0], COUNTERSHAFT[1], CHAIN_Z);
  g.add(mesh(s, mat("steel"), `drive sprocket ${FRONT_SPROCKET_T}T`));
  return g;
}

export function buildRearSprocket() {
  const g = group("rear_sprocket");
  const pr = sprocketPitchR(REAR_SPROCKET_T);
  const s = extrude(sprocketShape(REAR_SPROCKET_T, pr, 52, 5, 22, pr - 48), 7.5, 0.3);
  s.translate(REAR_AXLE[0], REAR_AXLE[1], CHAIN_Z);
  g.add(mesh(s, mat("billetAluminium"), `driven sprocket ${REAR_SPROCKET_T}T`));
  const n = hexBoltGeometry(10, 1);
  n.rotateX(-Math.PI / 2);
  const nm: THREE.Matrix4[] = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    nm.push(new THREE.Matrix4().makeTranslation(REAR_AXLE[0] + Math.cos(a) * 64, REAR_AXLE[1] + Math.sin(a) * 64, CHAIN_Z - 5));
  }
  g.add(instanced(n, mat("zincBolt"), nm, "sprocket nuts ×5"));
  return g;
}

/** Chain path: open belt around the two sprockets (pitch circles). */
export function chainPath() {
  const c1 = new THREE.Vector2(COUNTERSHAFT[0], COUNTERSHAFT[1]);
  const c2 = new THREE.Vector2(REAR_AXLE[0], REAR_AXLE[1]);
  const r1 = sprocketPitchR(FRONT_SPROCKET_T);
  const r2 = sprocketPitchR(REAR_SPROCKET_T);
  const d = c1.distanceTo(c2);
  const base = Math.atan2(c2.y - c1.y, c2.x - c1.x);
  const phi = Math.acos((r1 - r2) / d);
  // tangent points (external tangents): angles around each centre
  const top1 = base + phi; // on small sprocket
  const bot1 = base - phi;
  const pts: THREE.Vector2[] = [];
  const arc = (c: THREE.Vector2, r: number, a0: number, a1: number, n: number) => {
    for (let i = 0; i <= n; i++) {
      const a = a0 + ((a1 - a0) * i) / n;
      pts.push(new THREE.Vector2(c.x + Math.cos(a) * r, c.y + Math.sin(a) * r));
    }
  };
  // around small (front) sprocket: from bottom tangent to top tangent the long way (front side)
  arc(c1, r1, bot1, top1 - Math.PI * 2, 24);
  arc(c2, r2, top1, bot1, 60);
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p.x, p.y, CHAIN_Z)), true, "centripetal");
  return curve;
}

export function buildChain() {
  const g = group("chain");
  const curve = chainPath();
  const len = curve.getLength();
  const links = Math.round(len / CHAIN_PITCH);
  const plate = new THREE.Shape();
  plate.absarc(-CHAIN_PITCH / 2, 0, 7.4, Math.PI / 2, Math.PI * 1.5, false);
  plate.lineTo(CHAIN_PITCH / 2, -6.2);
  plate.absarc(CHAIN_PITCH / 2, 0, 7.4, -Math.PI / 2, Math.PI / 2, false);
  plate.closePath();
  [-1, 1].forEach((k) => {
    const h = new THREE.Path();
    h.absarc((k * CHAIN_PITCH) / 2, 0, 2.6, 0, Math.PI * 2, true);
    plate.holes.push(h);
  });
  const plateGeo = extrude(plate, 2, 0.2);
  const roller = latheZ([[2.6, -5], [5.08, -5], [5.08, 5], [2.6, 5]], 16);
  const pin = latheZ([[0, -10], [2.6, -10], [2.6, 10], [0, 10]], 10);
  const innerM: THREE.Matrix4[] = [];
  const outerM: THREE.Matrix4[] = [];
  const rollerM: THREE.Matrix4[] = [];
  for (let i = 0; i < links; i++) {
    const t = (i + 0.5) / links;
    const p = curve.getPointAt(t);
    const tan = curve.getTangentAt(t);
    const ang = Math.atan2(tan.y, tan.x);
    const rot = new THREE.Matrix4().makeRotationZ(ang);
    const outer = i % 2 === 0;
    [-1, 1].forEach((s) => {
      const z = s * (outer ? 8.5 : 6.2);
      (outer ? outerM : innerM).push(new THREE.Matrix4().makeTranslation(p.x, p.y, CHAIN_Z + z).multiply(rot));
    });
    const p0 = curve.getPointAt(i / links);
    rollerM.push(new THREE.Matrix4().makeTranslation(p0.x, p0.y, CHAIN_Z));
  }
  g.add(instanced(plateGeo, mat("steel"), innerM, "inner link plates"));
  g.add(instanced(plateGeo, mat("goldAnodised"), outerM, "outer link plates"));
  g.add(instanced(roller, mat("steel"), rollerM, `rollers ×${links}`));
  g.add(instanced(pin, mat("chrome"), rollerM, "pins + O-rings"));
  g.userData.links = links;
  return g;
}

export function buildChainGuard() {
  const g = group("chain_guard");
  const [px, py] = SWINGARM_PIVOT;
  const guard = extrude(smoothShape([[px - 210, py + 24], [REAR_AXLE[0] + 150, REAR_AXLE[1] + 72], [REAR_AXLE[0] + 120, REAR_AXLE[1] + 58], [px - 200, py + 12]]), 34, 1.5);
  guard.translate(0, 0, CHAIN_Z - 2);
  g.add(mesh(guard, mat("plasticBlack"), "upper chain guard"));
  const cs = extrude(roundedRectShape(80, 54, 12), 26, 3);
  cs.translate(COUNTERSHAFT[0], COUNTERSHAFT[1], CHAIN_Z - 22);
  g.add(mesh(cs, mat("engineBlack"), "drive sprocket cover"));
  return g;
}

export { mergeSimple, AXLE_S };
