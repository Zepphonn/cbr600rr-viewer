/**
 * Electronics (ECU, battery, harness, meter, horn, taillight) and the 4-2-1
 * centre-up / under-seat exhaust.
 */
import * as THREE from "three";
import { CRANK, CYL_TILT, CYL_Z, DECK_S } from "./layout";
import { mat } from "./materials";
import { lathe, latheX, extrude, smoothShape, roundedRectShape, mesh, instanced, group, tube, alignY, type V3 } from "./util";
import { loftSections, refineSections, type Section } from "./shapes";

function roundedBox(w: number, h: number, d: number, r: number, at: V3) {
  const g = extrude(roundedRectShape(w, h, r), d, Math.min(r, 3));
  g.translate(...at);
  return g;
}

export function buildEcu() {
  const g = group("ecu");
  g.add(mesh(roundedBox(130, 34, 96, 6, [-372, 772, 0]), mat("pcb"), "PGM-FI unit housing"));
  const conn = extrude(roundedRectShape(40, 18, 3), 30, 1);
  conn.rotateY(Math.PI / 2);
  g.add(instanced(conn, mat("plasticBlack"), [-20, 20].map((z) => new THREE.Matrix4().makeTranslation(-298, 772, z)), "ECU connectors"));
  const ribs = extrude(roundedRectShape(110, 4, 1), 90, 0);
  g.add(instanced(ribs, mat("pcb"), [0, 1, 2].map((k) => new THREE.Matrix4().makeTranslation(-372, 791 + k * 0.01, -30 + k * 30).multiply(new THREE.Matrix4().makeScale(1, 1, 0.3))), "heat ribs"));
  return g;
}

export function buildBattery() {
  const g = group("battery");
  g.add(mesh(roundedBox(150, 94, 87, 4, [-268, 700, 0]), mat("battery"), "YTZ10S case"));
  const term = lathe([[0, 0], [7, 0], [7, 10], [5, 12], [0, 12]], 16);
  g.add(instanced(term, mat("copper"), [-1, 1].map((s) => new THREE.Matrix4().makeTranslation(-268 + s * 55, 747, 26)), "terminals"));
  const strap = tube([[-268, 700, -48], [-268, 752, -46], [-268, 752, 46], [-268, 700, 48]], 4, 20, 8);
  g.add(mesh(strap, mat("rubber"), "battery band"));
  return g;
}

export function buildWireHarness() {
  const g = group("wire_harness");
  const main = tube([[470, 780, 0], [380, 800, 60], [250, 790, 120], [60, 780, 130], [-140, 770, 90], [-300, 760, 40], [-500, 800, 0], [-760, 870, 0], [-960, 890, 0]], 7, 160, 10);
  g.add(mesh(main, mat("wire"), "main loom"));
  const branches: V3[][] = [
    [[60, 780, 130], [140, 660, 130], [220, 600, 60]], // to coils / TB sensors
    [[-140, 770, 90], [-150, 600, 120], [-90, 450, -40]], // to engine sensors
    [[380, 800, 60], [520, 840, 60], [570, 900, 40]], // to meter
    [[470, 780, 0], [600, 700, 60], [700, 672, 110]], // headlight
    [[-300, 760, 40], [-372, 772, 40]], // ECU
  ];
  branches.forEach((b, i) => g.add(mesh(tube(b, 4, 40, 8), mat("wire"), `branch ${i + 1}`)));
  const fuse = extrude(roundedRectShape(50, 24, 3), 36, 1);
  fuse.translate(-330, 735, -80);
  g.add(mesh(fuse, mat("plasticBlack"), "fuse box"));
  return g;
}

export function buildInstrumentCluster() {
  const g = group("instrument_cluster");
  const housing = extrude(smoothShape([[-70, -45], [70, -45], [90, 10], [60, 55], [-60, 55], [-90, 10]]), 34, 4);
  housing.rotateY(Math.PI / 2);
  housing.rotateZ(0.55);
  housing.translate(588, 936, 0);
  g.add(mesh(housing, mat("plasticBlack"), "meter housing"));
  const lcd = extrude(roundedRectShape(80, 40, 4), 2, 0);
  lcd.rotateY(Math.PI / 2);
  lcd.rotateZ(0.55);
  lcd.translate(574, 928, 22);
  g.add(mesh(lcd, mat("lens"), "LCD"));
  const tach = lathe([[0, 0], [34, 0], [36, 2], [36, 6], [30, 6], [0, 2]], 48);
  tach.applyMatrix4(alignY([572, 940, -34], [-Math.sin(0.55 + Math.PI / 2) * -1, Math.cos(0.55), 0]));
  g.add(mesh(tach, mat("chrome"), "tachometer bezel"));
  return g;
}

export function buildHorn() {
  const g = group("horn");
  const h = lathe([[0, 0], [36, 0], [38, 4], [38, 22], [12, 30], [0, 30]], 40);
  h.applyMatrix4(alignY([470, 520, -110], [1, 0.3, 0]));
  g.add(mesh(h, mat("plasticBlack"), "horn (high)"));
  return g;
}

export function buildTaillight() {
  const g = group("taillight");
  const secs: Section[] = [
    { x: -905, cy: 858, hy: 20, hz: 70, n: 2.4 },
    { x: -962, cy: 886, hy: 17, hz: 44, n: 2.2 },
    { x: -1000, cy: 908, hy: 8, hz: 14, n: 2 },
  ];
  g.add(mesh(loftSections(refineSections(secs, 3), 0, 360, 32, true), mat("ledRed"), "LED taillight"));
  [-1, 1].forEach((s) => {
    const stalk = latheX([[0, 0], [6, 0], [6, 50], [0, 50]], 12);
    stalk.rotateY(s * 1.2);
    stalk.translate(-900, 858, s * 70);
    g.add(mesh(stalk, mat("plasticBlack"), "winker stalk"));
    const lens = lathe([[0, 0], [12, 0], [14, 10], [12, 22], [0, 24]], 20);
    lens.rotateZ(Math.PI / 2);
    lens.translate(-930, 858, s * 112);
    g.add(mesh(lens, mat("lens"), "rear winker"));
  });
  return g;
}

// ---- Exhaust -------------------------------------------------------------------
function portWorld(z: number): V3 {
  const v = new THREE.Vector3(124, DECK_S + 22, z).applyAxisAngle(new THREE.Vector3(0, 0, 1), -CYL_TILT);
  return [v.x + CRANK[0], v.y + CRANK[1], z];
}

export function buildExhaustHeaders() {
  const g = group("exhaust_headers");
  const r = 18;
  CYL_Z.forEach((z, i) => {
    const p = portWorld(z);
    const pair = i === 0 || i === 3 ? -1 : 1; // 1-4 and 2-3 paired
    const mergeZ = pair < 0 ? -38 : 38; // 1-4 and 2-3 share a merge (180° crank)
    const path: V3[] = [
      p,
      [p[0] + 34, p[1] - 30, z],
      [p[0] + 46, p[1] - 120, z * 0.9],
      [p[0] + 22, 210 + pair * 6, z * 0.65],
      [p[0] - 40, 178, mergeZ * 1.4],
      [p[0] - 90, 170, mergeZ],
    ];
    g.add(mesh(tube(path, r, 80, 16), mat("titaniumHeat"), `header ${i + 1}`));
  });
  const flange = extrude(roundedRectShape(64, 22, 6), 6, 1);
  const fm = CYL_Z.map((z) => {
    const p = portWorld(z);
    return new THREE.Matrix4().makeTranslation(p[0], p[1], z).multiply(new THREE.Matrix4().makeRotationZ(-CYL_TILT - 0.25)).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2));
  });
  g.add(instanced(flange, mat("stainless"), fm, "header flanges ×4"));
  return g;
}

export function buildExhaustCollector() {
  const g = group("exhaust_collector");
  const start = portWorld(0)[0] - 90;
  [-38, 38].forEach((z) => g.add(mesh(tube([[start, 170, z], [start - 40, 166, z * 0.7], [start - 80, 164, z * 0.1]], 22, 20, 16), mat("titaniumHeat"), "2-into-1 junction")));
  const cat = latheX(
    [[0, 0], [26, 0], [44, 30], [46, 40], [46, 150], [44, 160], [26, 190], [0, 190]],
    40,
  );
  cat.rotateZ(Math.PI); // run rearwards
  cat.translate(start - 80, 165, 0);
  g.add(mesh(cat, mat("stainless"), "catalyser chamber"));
  const link = tube([[start - 270, 165, 0], [-170, 200, 40], [-262, 330, 70], [-320, 520, 70], [-410, 680, 40], [-452, 730, 10]], 24, 80, 16);
  g.add(mesh(link, mat("titaniumHeat"), "centre-up link pipe"));
  const valve = latheX([[0, 0], [30, 0], [30, 36], [0, 36]], 32);
  valve.rotateZ(-1.1);
  valve.translate(-330, 520, 70);
  g.add(mesh(valve, mat("stainless"), "exhaust control valve body"));
  // O2 sensor
  const o2 = lathe([[0, 0], [9, 0], [11, 6], [11, 20], [7, 26], [7, 50], [0, 50]], 16);
  o2.translate(start - 40, 186, -10);
  g.add(mesh(o2, mat("steel"), "O2 sensor"));
  return g;
}

export function buildExhaustServo() {
  const g = group("exhaust_servo");
  g.add(mesh(roundedBox(70, 50, 40, 6, [-300, 620, 130]), mat("plasticBlack"), "servo motor"));
  const pulley = lathe([[0, 0], [16, 0], [16, 8], [0, 8]], 24);
  pulley.rotateX(Math.PI / 2);
  pulley.translate(-300, 620, 154);
  g.add(mesh(pulley, mat("billetAluminium"), "servo pulley"));
  [-6, 6].forEach((d) => g.add(mesh(tube([[-300, 620 + d, 158], [-320, 580 + d, 120], [-330, 530 + d, 100]], 2.4, 20, 6), mat("wire"), "valve cable")));
  return g;
}

export function buildUnderSeatMuffler() {
  const g = group("under_seat_muffler");
  const secs: Section[] = [
    { x: -446, cy: 740, hy: 20, hz: 30, n: 2.2 },
    { x: -500, cy: 752, hy: 58, hz: 92, n: 2.6 },
    { x: -680, cy: 770, hy: 62, hz: 96, n: 2.8 },
    { x: -840, cy: 790, hy: 50, hz: 80, n: 2.6 },
    { x: -870, cy: 795, hy: 30, hz: 60, n: 2.4 },
  ];
  g.add(mesh(loftSections(refineSections(secs, 5), 0, 360, 48, true), mat("titaniumHeat"), "muffler body"));
  const tip = latheX([[24, 0], [28, 0], [30, 50], [26, 54], [22, 50], [22, 4]], 40);
  tip.rotateZ(Math.PI);
  g.add(instanced(tip, mat("stainless"), [-1, 1].map((s) => new THREE.Matrix4().makeTranslation(-850, 796, s * 38)), "outlet tips ×2"));
  const strap = tube([[-600, 700, -100], [-600, 840, -60], [-600, 840, 60], [-600, 700, 100]], 4, 20, 8);
  g.add(mesh(strap, mat("stainless"), "muffler band"));
  return g;
}

export function buildHeatShield() {
  const secs: Section[] = [
    { x: -470, cy: 752, hy: 74, hz: 110, n: 2.6 },
    { x: -680, cy: 772, hy: 76, hz: 112, n: 2.8 },
    { x: -830, cy: 790, hy: 62, hz: 92, n: 2.6 },
  ];
  return group("heat_shield", mesh(loftSections(refineSections(secs, 4), -40, 30, 24), mat("plasticBlack"), "heat guard"));
}
