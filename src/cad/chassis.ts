/**
 * Frame, steering, front fork, swingarm and Unit Pro-Link rear suspension.
 */
import * as THREE from "three";
import {
  FORK, HEAD_PIPE, STEER_U, STEER_N, FORK_OFFSET, steerPoint, forkPoint, AXLE_S, SWINGARM_PIVOT, REAR_AXLE, CRANK, CHAIN_Z,
  MAINSHAFT, FRONT_AXLE,
} from "./layout";
import { mat } from "./materials";
import {
  lathe, latheZ, extrude, roundedRectShape, smoothShape, sweep, tube, mesh, instanced, group, hexBoltGeometry,
  socketBoltGeometry, mergeSimple, alignY, type V3,
} from "./util";
import { helixGeometry } from "./shapes";

const UP: V3 = [STEER_U[0], STEER_U[1], 0];

/** Geometry along the fork/steer axis: lathe profile (r, s) mapped to world. */
function alongAxis(profile: [number, number][], at: (s: number) => [number, number], z: number, s0: number, segs = 40) {
  const g = lathe(profile.map(([r, s]) => [r, s - s0] as [number, number]), segs);
  const [x, y] = at(s0);
  g.applyMatrix4(alignY([x, y, z], UP));
  return g;
}

// ---------------------------------------------------------------------------
export function buildMainFrame() {
  const g = group("main_frame");
  // Head pipe
  g.add(mesh(alongAxis([[HEAD_PIPE.r, HEAD_PIPE.from], [HEAD_PIPE.r + 3, HEAD_PIPE.from + 6], [HEAD_PIPE.r + 3, HEAD_PIPE.to - 6], [HEAD_PIPE.r, HEAD_PIPE.to], [18, HEAD_PIPE.to], [18, HEAD_PIPE.from]], steerPoint, 0, HEAD_PIPE.from), mat("frameAluminium"), "head pipe"));
  const [hx, hy] = steerPoint((HEAD_PIPE.from + HEAD_PIPE.to) / 2);
  const spar = roundedRectShape(34, 92, 9);
  [-1, 1].forEach((side) => {
    const path: V3[] = [
      [hx - 8, hy + 10, side * 30],
      [hx - 70, hy - 2, side * 105],
      [hx - 180, hy - 40, side * 158],
      [CRANK[0] - 30, hy - 110, side * 172],
      [MAINSHAFT[0] - 60, hy - 190, side * 168],
      [SWINGARM_PIVOT[0] - 18, SWINGARM_PIVOT[1] + 70, side * 160],
    ];
    g.add(mesh(sweep(spar, path, 90), mat("frameAluminium"), side < 0 ? "left spar" : "right spar"));
    // Pivot plate (cast) — side profile
    const plate = extrude(
      smoothShape([
        [SWINGARM_PIVOT[0] - 50, SWINGARM_PIVOT[1] + 110],
        [SWINGARM_PIVOT[0] + 40, SWINGARM_PIVOT[1] + 90],
        [SWINGARM_PIVOT[0] + 38, SWINGARM_PIVOT[1] - 30],
        [SWINGARM_PIVOT[0] + 10, SWINGARM_PIVOT[1] - 95],
        [SWINGARM_PIVOT[0] - 40, SWINGARM_PIVOT[1] - 85],
        [SWINGARM_PIVOT[0] - 52, SWINGARM_PIVOT[1] - 20],
      ]),
      22,
      3,
    );
    plate.translate(0, 0, side * 152);
    g.add(mesh(plate, mat("frameAluminium"), "pivot plate"));
    // Front engine hanger (cast lug from spar down to cylinder head)
    const hanger = extrude(smoothShape([[hx - 170, hy - 30], [hx - 120, hy - 50], [CRANK[0] + 140, CRANK[1] + 210], [CRANK[0] + 110, CRANK[1] + 190]]), 18, 2);
    hanger.translate(0, 0, side * 150);
    g.add(mesh(hanger, mat("frameAluminium"), "engine hanger"));
  });
  // Pivot boss / cross tube
  const pivot = latheZ([[0, -170], [24, -170], [24, 170], [0, 170]], 32);
  pivot.translate(SWINGARM_PIVOT[0], SWINGARM_PIVOT[1], 0);
  g.add(mesh(pivot, mat("frameAluminium"), "pivot cross tube"));
  // Upper cross member behind airbox
  const cross = sweep(roundedRectShape(30, 50, 8), [[MAINSHAFT[0] - 64, MAINSHAFT[1] + 210, -150], [MAINSHAFT[0] - 70, MAINSHAFT[1] + 222, 0], [MAINSHAFT[0] - 64, MAINSHAFT[1] + 210, 150]], 30);
  g.add(mesh(cross, mat("frameAluminium"), "upper cross member"));
  return g;
}

export function buildSubframe() {
  const g = group("subframe");
  const prof = roundedRectShape(18, 28, 4);
  const top = SWINGARM_PIVOT[1] + 300;
  [-1, 1].forEach((s) => {
    g.add(mesh(sweep(prof, [[SWINGARM_PIVOT[0] - 40, top, s * 120], [-380, top + 40, s * 105], [-700, top + 95, s * 70], [-860, top + 130, s * 40]], 60), mat("castAluminium"), "seat rail"));
    g.add(mesh(sweep(prof, [[SWINGARM_PIVOT[0] - 30, SWINGARM_PIVOT[1] + 110, s * 150], [-330, top - 70, s * 118], [-560, top + 60, s * 92]], 50), mat("castAluminium"), "lower stay"));
  });
  const bridge = sweep(roundedRectShape(14, 24, 4), [[-640, top + 85, -86], [-648, top + 92, 0], [-640, top + 85, 86]], 20);
  g.add(mesh(bridge, mat("castAluminium"), "rear bridge"));
  const bolt = socketBoltGeometry(10, 30);
  const m = [-1, 1].flatMap((s) => [
    new THREE.Matrix4().makeTranslation(SWINGARM_PIVOT[0] - 40, top, s * 132).multiply(new THREE.Matrix4().makeRotationX((s * Math.PI) / 2)),
    new THREE.Matrix4().makeTranslation(SWINGARM_PIVOT[0] - 30, SWINGARM_PIVOT[1] + 110, s * 162).multiply(new THREE.Matrix4().makeRotationX((s * Math.PI) / 2)),
  ]);
  g.add(instanced(bolt, mat("zincBolt"), m, "subframe bolts M10 ×4"));
  return g;
}

export function buildEngineHangerBolts() {
  const g = group("engine_hanger_bolts");
  const long = latheZ([[0, -144], [6, -144], [6, 144], [0, 144]], 20);
  const head = hexBoltGeometry(12, 1);
  const pos: V3[] = [
    [CRANK[0] + 125, CRANK[1] + 200, 0],
    [MAINSHAFT[0] - 60, MAINSHAFT[1] + 40, 0],
    [MAINSHAFT[0] - 52, MAINSHAFT[1] - 80, 0],
  ];
  g.add(instanced(long, mat("zincBolt"), pos.map((p) => new THREE.Matrix4().makeTranslation(...p)), "through-bolts 12 mm"));
  g.add(instanced(head, mat("zincBolt"), pos.map((p) => new THREE.Matrix4().makeTranslation(p[0], p[1], 150).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2))), "bolt heads"));
  return g;
}

function bridgeShape(width: number, holeR: number, stemR: number) {
  const s = smoothShape([
    [-FORK.halfSpacing - 34, -6],
    [-FORK.halfSpacing - 30, 30],
    [0, 50],
    [FORK.halfSpacing + 30, 30],
    [FORK.halfSpacing + 34, -6],
    [FORK.halfSpacing, -34],
    [0, -50 - width * 0],
    [-FORK.halfSpacing, -34],
  ]);
  [-1, 1].forEach((k) => {
    const h = new THREE.Path();
    h.absarc(k * FORK.halfSpacing, 0, holeR, 0, Math.PI * 2, true);
    s.holes.push(h);
  });
  const st = new THREE.Path();
  st.absarc(0, -FORK_OFFSET, stemR, 0, Math.PI * 2, true);
  s.holes.push(st);
  return s;
}

/** Place a bridge (drawn in local XY: X = lateral, Y = forward offset) perpendicular to the steer axis. */
function placeBridge(geo: THREE.BufferGeometry, s: number) {
  // local: x → world z, y → forward normal, z → steer axis
  const [x, y] = forkPoint(s);
  const zAxis = new THREE.Vector3(UP[0], UP[1], 0);
  const yAxis = new THREE.Vector3(STEER_N[0], STEER_N[1], 0);
  const xAxis = new THREE.Vector3(0, 0, 1);
  const m = new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis).setPosition(x, y, 0);
  geo.applyMatrix4(m);
  return geo;
}

export function buildTopBridge() {
  const g = group("top_bridge");
  g.add(mesh(placeBridge(extrude(bridgeShape(0, FORK.outerR, 12), 18, 2), FORK.topBridgeS), mat("castAluminium"), "top bridge"));
  const nut = hexBoltGeometry(24, 1);
  const [x, y] = steerPoint(FORK.topBridgeS + 12);
  nut.applyMatrix4(alignY([x, y, 0], UP));
  g.add(mesh(nut, mat("chrome"), "steering stem nut"));
  return g;
}

export function buildBottomBridge() {
  const g = group("bottom_bridge");
  g.add(mesh(placeBridge(extrude(bridgeShape(0, FORK.outerR, 13), 34, 3), FORK.bottomBridgeS), mat("castAluminium"), "bottom bridge"));
  g.add(mesh(alongAxis([[0, FORK.bottomBridgeS], [13, FORK.bottomBridgeS], [13, FORK.topBridgeS], [0, FORK.topBridgeS]], steerPoint, 0, FORK.bottomBridgeS, 24), mat("steel"), "steering stem"));
  const b0 = HEAD_PIPE.from - 2;
  const brg = alongAxis([[13, b0], [26, b0], [26, b0 + 16], [13, b0 + 16]], steerPoint, 0, b0, 32);
  g.add(mesh(brg, mat("steel"), "taper bearing"));
  return g;
}

export function buildClipOns() {
  const g = group("clip_ons");
  [-1, 1].forEach((side) => {
    const s0 = FORK.bottomBridgeS + 120;
    const [x, y] = forkPoint(s0);
    const clamp = alongAxis([[FORK.outerR, s0], [FORK.outerR + 7, s0], [FORK.outerR + 7, s0 + 38], [FORK.outerR, s0 + 38]], forkPoint, side * FORK.halfSpacing, s0, 32);
    g.add(mesh(clamp, mat("castAluminium"), "clip-on clamp"));
    const bar = tube([[x - 10, y + 18, side * (FORK.halfSpacing + 28)], [x - 40, y + 8, side * 240], [x - 70, y, side * 315]], 11, 24, 16);
    g.add(mesh(bar, mat("steel"), "handlebar"));
    const grip = tube([[x - 52, y + 4, side * 270], [x - 72, y, side * 325]], 16, 12, 20);
    g.add(mesh(grip, mat("rubber"), "grip"));
    const end = latheZ([[0, 0], [17, 0], [17, 14], [12, 18], [0, 18]], 24);
    end.translate(x - 72, y, side * 325);
    if (side < 0) end.scale(1, 1, 1);
    g.add(mesh(end, mat("chrome"), "bar end weight"));
    // lever
    const lever = extrude(smoothShape([[0, 0], [16, -6], [150, -24], [154, -18], [24, 8]]), 7, 1);
    lever.rotateX(Math.PI / 2);
    lever.rotateY(Math.PI + side * 1.25); // swing the blade outboard, ahead of the grip
    lever.translate(x - 30, y + 6, side * (FORK.halfSpacing + 95));
    g.add(mesh(lever, mat("billetAluminium"), side > 0 ? "front brake lever" : "clutch lever"));
    // switch housing
    const sw = extrude(smoothShape([[-24, -20], [24, -20], [30, 10], [0, 26], [-30, 10]]), 34, 3);
    sw.rotateY(Math.PI / 2);
    sw.translate(x - 50, y + 8, side * (FORK.halfSpacing + 150));
    g.add(mesh(sw, mat("plasticBlack"), "switch housing"));
  });
  return g;
}

export function buildSteeringDamper() {
  const g = group("steering_damper");
  const [x, y] = steerPoint(FORK.topBridgeS - 10);
  const body = latheZ([[0, -46], [22, -46], [26, -40], [26, 40], [22, 46], [0, 46]], 36);
  body.translate(x - 70, y - 12, 0);
  g.add(mesh(body, mat("castAluminium"), "HESD damper body"));
  const arm = extrude(smoothShape([[0, -6], [70, -8], [72, 8], [0, 6]]), 8, 1);
  arm.rotateX(Math.PI / 2);
  arm.translate(x - 70, y - 2, 0);
  g.add(mesh(arm, mat("steel"), "damper arm"));
  return g;
}

export function buildFootpegs() {
  const g = group("footpegs");
  [-1, 1].forEach((side) => {
    const plate = extrude(
      smoothShape([[-250, 520], [-150, 470], [-120, 380], [-170, 300], [-235, 330], [-275, 440]]),
      8,
      1.5,
    );
    plate.translate(0, 0, side * 185);
    g.add(mesh(plate, mat("castAluminium"), "rearset hanger"));
    const peg = latheZ([[0, 0], [11, 0], [11, 70], [9, 74], [0, 74]], 24);
    if (side < 0) peg.rotateY(Math.PI);
    peg.translate(-226, 370, side * 189);
    g.add(mesh(peg, mat("billetAluminium"), "footpeg"));
    const knurl = latheZ([[11, 12], [12.4, 12], [12.4, 60], [11, 60]], 24);
    if (side < 0) knurl.rotateY(Math.PI);
    knurl.translate(-226, 370, side * 189);
    g.add(mesh(knurl, mat("rubber"), "peg rubber"));
    const lever = tube([[-226, 380, side * 200], [-150, 395, side * 205], [-60, 380, side * 212]], 5.5, 20, 10);
    g.add(mesh(lever, mat("forgedSteel"), side > 0 ? "brake pedal" : "gearshift lever"));
  });
  return g;
}

export function buildSideStand() {
  const g = group("side_stand");
  const bar = tube([[-60, 250, -175], [-150, 150, -230], [-260, 30, -280], [-282, 8, -288]], 9, 30, 14);
  g.add(mesh(bar, mat("forgedSteel"), "stand bar"));
  const foot = extrude(roundedRectShape(52, 6, 3), 30, 1);
  foot.translate(-282, 4, -288);
  g.add(mesh(foot, mat("forgedSteel"), "stand foot"));
  const bracket = extrude(smoothShape([[-80, 300], [-30, 300], [-30, 230], [-80, 220]]), 14, 2);
  bracket.translate(0, 0, -170);
  g.add(mesh(bracket, mat("castAluminium"), "stand bracket"));
  const spring = helixGeometry(5, 1.4, 90, 22);
  spring.applyMatrix4(alignY([-70, 240, -185], [-0.6, -0.8, -0.2]));
  g.add(mesh(spring, mat("steel"), "return spring"));
  return g;
}

// ---- Front fork ----------------------------------------------------------
export function buildForkLeg(side: 1 | -1) {
  const z = side * FORK.halfSpacing;
  const g = group(side > 0 ? "fork_right" : "fork_left");
  // Inner tube (lower, slides) 41 mm
  g.add(mesh(alongAxis([[FORK.tubeR, FORK.innerFrom], [FORK.tubeR, FORK.innerTo]].concat([[FORK.tubeR - 2, FORK.innerTo], [FORK.tubeR - 2, FORK.innerFrom]]) as [number, number][], forkPoint, z, FORK.innerFrom, 48), mat("chrome"), "inner tube Ø41"));
  // Outer tube (upper, gold anodised)
  g.add(
    mesh(
      alongAxis(
        [
          [FORK.outerR - 2, FORK.outerFrom],
          [FORK.outerR + 4, FORK.outerFrom],
          [FORK.outerR + 4, FORK.outerFrom + 24],
          [FORK.outerR + 1.5, FORK.outerFrom + 34],
          [FORK.outerR, FORK.outerTo - 8],
          [FORK.outerR - 3, FORK.outerTo],
          [FORK.outerR - 4, FORK.outerTo],
          [FORK.outerR - 4, FORK.outerFrom],
        ],
        forkPoint,
        z,
        FORK.outerFrom,
        48,
      ),
      mat("goldAnodised"),
      "outer tube",
    ),
  );
  // Top cap with preload adjuster
  g.add(mesh(alongAxis([[0, FORK.outerTo], [FORK.outerR - 4, FORK.outerTo], [FORK.outerR - 4, FORK.outerTo + 8], [10, FORK.outerTo + 10], [10, FORK.outerTo + 20], [0, FORK.outerTo + 20]], forkPoint, z, FORK.outerTo, 6), mat("blackAnodised"), "fork cap"));
  // Axle bracket with radial caliper mounts (cast into the bottom of inner tube)
  const [ax, ay] = forkPoint(AXLE_S);
  const foot = extrude(
    smoothShape([
      [-26, -40],
      [24, -36],
      [32, 0],
      [26, 40],
      [10, 120],
      [-22, 120],
      [-34, 0],
    ]),
    34,
    3,
  );
  // rotate into fork orientation: local Y → fork axis
  foot.applyMatrix4(new THREE.Matrix4().makeRotationZ(Math.atan2(UP[1], UP[0]) - Math.PI / 2));
  foot.translate(ax, ay, z + side * 2);
  g.add(mesh(foot, mat("blackAnodised"), "axle bracket"));
  // Radial caliper lugs (behind the axle)
  const lugs = extrude(smoothShape([[-40, 30], [-112, 52], [-124, 206], [-70, 196]]), 16, 2);
  lugs.applyMatrix4(new THREE.Matrix4().makeRotationZ(Math.atan2(UP[1], UP[0]) - Math.PI / 2));
  lugs.translate(ax, ay, z - side * 4);
  g.add(mesh(lugs, mat("blackAnodised"), "radial mount lugs"));
  // Axle pinch bolts M8 ×2 (22 N·m)
  const pb = socketBoltGeometry(8, 30);
  const pm = [-14, 14].map((d) => new THREE.Matrix4().makeTranslation(ax - 26, ay + d, z).multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 2)));
  g.add(instanced(pb, mat("zincBolt"), pm, "axle pinch bolts"));
  return g;
}

// ---- Rear --------------------------------------------------------------
export function buildSwingarm() {
  const g = group("swingarm");
  const [px, py] = SWINGARM_PIVOT;
  const [rx, ry] = REAR_AXLE;
    // Arms as side-profile extrusions (no sweep twist). Right arm is gull-shaped
  // (arched upward) to clear the centre-up exhaust link pipe.
  const armProfile = (arch: number): [number, number][] => [
    [px + 10, py + 40],
    [px - 180, py + 26 + arch],
    [px - 360, py + 10 + arch * 0.7],
    [rx + 40, ry + 32],
    [rx - 30, ry + 28],
    [rx - 30, ry - 28],
    [rx + 40, ry - 30],
    [px - 360, py - 52 + arch * 0.4],
    [px - 180, py - 44 + arch * 0.6],
    [px + 10, py - 40],
  ];
  const left = extrude(smoothShape(armProfile(0), 96), 34, 4);
  left.translate(0, 0, -126);
  g.add(mesh(left, mat("castAluminium"), "left arm"));
  const right = extrude(smoothShape(armProfile(46), 96), 34, 4);
  right.translate(0, 0, 126);
  g.add(mesh(right, mat("castAluminium"), "right arm (gull)"));
  // Pivot tube
  const pt = latheZ([[16, -128], [30, -128], [30, 128], [16, 128]], 36);
  pt.translate(px, py, 0);
  g.add(mesh(pt, mat("castAluminium"), "pivot tube"));
  // Cross member with Unit Pro-Link top mount
  g.add(mesh(sweep(roundedRectShape(40, 60, 12), [[px - 110, py + 10, -122], [px - 112, py + 24, 0], [px - 110, py + 10, 122]], 30), mat("castAluminium"), "cross member"));
  const shockMount = extrude(smoothShape([[px - 70, py + 20], [px - 150, py + 30], [px - 120, py + 100], [px - 86, py + 92]]), 46, 3);
  g.add(mesh(shockMount, mat("castAluminium"), "shock top mount (Unit Pro-Link)"));
  // Axle plates & chain adjusters
  [-1, 1].forEach((s) => {
    const plate = extrude(smoothShape([[rx + 80, ry + 34], [rx - 34, ry + 26], [rx - 40, ry - 26], [rx + 80, ry - 34]]), 20, 2);
    plate.translate(0, 0, s * 128);
    g.add(mesh(plate, mat("castAluminium"), "axle plate"));
    const adj = latheX([[0, 0], [5, 0], [5, 70], [0, 70]]);
    adj.translate(rx - 40, ry, s * 128);
    g.add(mesh(adj, mat("zincBolt"), "chain adjuster bolt"));
  });
  // Chain slider
  const slider = sweep(roundedRectShape(10, 16, 4), [[px - 40, py + 26, CHAIN_Z - 18], [px - 160, py + 18, CHAIN_Z - 22], [px - 260, py + 10, CHAIN_Z - 22]], 20);
  g.add(mesh(slider, mat("plasticBlack"), "chain slider"));
  // Pivot bolt
  const pb = hexBoltGeometry(18, 290);
  pb.applyMatrix4(new THREE.Matrix4().makeRotationX(-Math.PI / 2));
  pb.translate(px, py, -165);
  g.add(mesh(pb, mat("zincBolt"), "pivot bolt"));
  return g;
}

function latheX(profile: [number, number][]) {
  const g = lathe(profile, 20);
  g.rotateZ(Math.PI / 2);
  return g;
}

export function buildRearShock() {
  const g = group("rear_shock");
  const [px, py] = SWINGARM_PIVOT;
  const top: V3 = [px - 108, py + 86, 0];
  const bottom: V3 = [px - 128, py - 132, 0];
  const dir: V3 = [top[0] - bottom[0], top[1] - bottom[1], 0];
  const L = Math.hypot(dir[0], dir[1]);
  const body = lathe(
    [
      [0, 0],
      [10, 0],
      [10, 12],
      [7, 16],
      [7, 72],
      [23, 76],
      [23, 150],
      [26, 154],
      [26, L - 26],
      [12, L - 18],
      [12, L],
      [0, L],
    ],
    36,
  );
  body.applyMatrix4(alignY(bottom, dir));
  g.add(mesh(body, mat("blackAnodised"), "damper body"));
  const spring = helixGeometry(29, 4.6, 110, 6.5, 28);
  spring.applyMatrix4(alignY([bottom[0] + (dir[0] / L) * 30, bottom[1] + (dir[1] / L) * 30, 0], dir));
  g.add(mesh(spring, mat("redCaliper"), "spring"));
  const eye = latheZ([[6, -11], [12, -11], [12, 11], [6, 11]], 24);
  const em = [top, bottom].map((p) => new THREE.Matrix4().makeTranslation(...p));
  g.add(instanced(eye, mat("steel"), em, "eyelets"));
  const reservoir = lathe([[0, 0], [17, 0], [18, 4], [18, 70], [17, 74], [0, 74]], 28);
  reservoir.applyMatrix4(alignY([top[0] - 30, top[1] - 120, 40], [0.2, 1, 0]));
  g.add(mesh(reservoir, mat("blackAnodised"), "gas reservoir"));
  const hose = tube([[top[0], top[1] - 30, 20], [top[0] - 20, top[1] - 40, 40], [top[0] - 28, top[1] - 50, 40]], 4, 12, 8);
  g.add(mesh(hose, mat("hose"), "reservoir hose"));
  return g;
}

export function buildProLinkLinkage() {
  const g = group("prolink_linkage");
  const [px, py] = SWINGARM_PIVOT;
  const plateShape = smoothShape([[-14, -10], [70, -18], [78, 6], [10, 18]]);
  [-1, 1].forEach((s) => {
    const p = extrude(plateShape, 8, 1);
    p.translate(px - 150, py - 150, s * 24);
    g.add(mesh(p, mat("forgedSteel"), "cushion arm plate"));
  });
  const rod = tube([[px - 80, py - 132, 0], [px + 40, py - 120, 0]], 10, 8, 16);
  g.add(mesh(rod, mat("forgedSteel"), "cushion connecting rod"));
  const b = hexBoltGeometry(10, 60);
  const bm = [[px - 128, py - 132], [px - 80, py - 140], [px + 40, py - 120]].map(([x, y]) => new THREE.Matrix4().makeTranslation(x, y, 34).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)));
  g.add(instanced(b, mat("zincBolt"), bm, "linkage bolts M10"));
  return g;
}

export { FRONT_AXLE, mergeSimple };
