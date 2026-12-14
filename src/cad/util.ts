/**
 * Pure geometry helpers. No React, no store access.
 */
import * as THREE from "three";

export type V3 = [number, number, number];

/** Revolve a (radius, height) profile around +Y. */
export function lathe(profile: [number, number][], segments = 48, phiStart = 0, phiLength = Math.PI * 2) {
  const pts = profile.map(([r, y]) => new THREE.Vector2(Math.max(r, 0.001), y));
  const g = new THREE.LatheGeometry(pts, segments, phiStart, phiLength);
  g.computeVertexNormals();
  return g;
}

/** Same as lathe() but the revolve axis is +Z (wheels, shafts, discs). */
export function latheZ(profile: [number, number][], segments = 48) {
  const g = lathe(profile, segments);
  g.rotateX(Math.PI / 2);
  return g;
}
/** Revolve axis = +X. */
export function latheX(profile: [number, number][], segments = 48) {
  const g = lathe(profile, segments);
  g.rotateZ(-Math.PI / 2);
  return g;
}

export function roundedRectShape(w: number, h: number, r: number, cx = 0, cy = 0) {
  const s = new THREE.Shape();
  const x = cx - w / 2;
  const y = cy - h / 2;
  r = Math.min(r, w / 2, h / 2);
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

export function circlePath(r: number, cx = 0, cy = 0, segments = 32, clockwise = false) {
  const p = new THREE.Path();
  p.absarc(cx, cy, r, 0, Math.PI * 2, clockwise);
  if (segments) p.getPoints(segments);
  return p;
}

export function polygonShape(pts: [number, number][]) {
  const s = new THREE.Shape();
  pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  s.closePath();
  return s;
}

/** Smooth closed outline through control points (CatmullRom in 2D). */
export function smoothShape(pts: [number, number][], divisions = 64) {
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)), true, "centripetal");
  const s = new THREE.Shape();
  curve.getPoints(divisions).forEach((p, i) => (i ? s.lineTo(p.x, p.y) : s.moveTo(p.x, p.y)));
  s.closePath();
  return s;
}

export function extrude(shape: THREE.Shape | THREE.Shape[], depth: number, bevel = 0, curveSegments = 24) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: bevel > 0 ? 3 : 0,
    curveSegments,
  });
  g.translate(0, 0, -depth / 2);
  g.computeVertexNormals();
  return g;
}

/** Extrude a profile in the XY plane, centred on Z (side-view panels). */
export function sidePanel(pts: [number, number][], thickness: number, bevel = 1.5, z = 0) {
  const g = extrude(smoothShape(pts), thickness, bevel);
  g.translate(0, 0, z);
  return g;
}

/** Sweep a closed 2D profile along a 3D path (frame spars, swingarm). */
export function sweep(profile: THREE.Shape, path: V3[], steps = 64, closed = false) {
  const curve = new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p)), closed, "centripetal");
  const g = new THREE.ExtrudeGeometry(profile, { steps, bevelEnabled: false, extrudePath: curve });
  g.computeVertexNormals();
  return g;
}

export function tube(path: V3[], radius: number, tubular = 64, radial = 16, tension = 0.5) {
  const curve = new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p)), false, "catmullrom", tension);
  return new THREE.TubeGeometry(curve, tubular, radius, radial, false);
}

/** Hex (flange) bolt head + shank, axis +Y, head top at y=0, shank downwards. */
export function hexBoltGeometry(d: number, length: number, flange = true) {
  const af = d * 1.5 + 1; // across-flats approx (M6 → 10)
  const hex = new THREE.Shape();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const r = af / Math.sqrt(3);
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    i ? hex.lineTo(x, y) : hex.moveTo(x, y);
  }
  hex.closePath();
  const headH = d * 0.65;
  const head = new THREE.ExtrudeGeometry(hex, { depth: headH, bevelEnabled: true, bevelSize: 0.3, bevelThickness: 0.3, bevelSegments: 1 });
  head.rotateX(-Math.PI / 2);
  head.translate(0, -headH, 0);
  const parts: THREE.BufferGeometry[] = [head];
  const shankProfile: [number, number][] = [
    [0, -headH - length],
    [d / 2 - 0.4, -headH - length],
    [d / 2, -headH - length + 0.6],
    [d / 2, -headH],
  ];
  if (flange) {
    shankProfile.push([af * 0.72, -headH], [af * 0.72, -headH + 0.9], [0, -headH + 0.9]);
  } else shankProfile.push([0, -headH]);
  parts.push(lathe(shankProfile, 16));
  return mergeSimple(parts);
}

/** Socket-head cap screw: axis +Y, head top at y=0. */
export function socketBoltGeometry(d: number, length: number) {
  const k = d; // head height
  const R = d * 0.75;
  const head = lathe(
    [
      [0, -k * 0.55],
      [d * 0.42, -k * 0.55],
      [d * 0.42, 0],
      [R - 0.4, 0],
      [R, -0.4],
      [R, -k],
      [d / 2, -k],
      [d / 2, -k - length],
      [0, -k - length],
    ],
    20,
  );
  return head;
}

/** Concatenate non-indexed / indexed geometries that share the same attributes. */
export function mergeSimple(geoms: THREE.BufferGeometry[]) {
  const ng = geoms.map((g) => (g.index ? g.toNonIndexed() : g));
  let count = 0;
  ng.forEach((g) => (count += g.attributes.position.count));
  const pos = new Float32Array(count * 3);
  const nor = new Float32Array(count * 3);
  let o = 0;
  ng.forEach((g) => {
    if (!g.attributes.normal) g.computeVertexNormals();
    pos.set(g.attributes.position.array as Float32Array, o * 3);
    nor.set(g.attributes.normal.array as Float32Array, o * 3);
    o += g.attributes.position.count;
  });
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  geoms.forEach((g) => g.dispose());
  ng.forEach((g) => g.dispose());
  return out;
}

/** Build a matrix that places a +Y-axis object at `pos`, pointing along `dir`. */
export function alignY(pos: V3, dir: V3, spin = 0) {
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...dir).normalize());
  if (spin) q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), spin));
  return new THREE.Matrix4().compose(new THREE.Vector3(...pos), q, new THREE.Vector3(1, 1, 1));
}

export function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, name?: string) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  if (name) m.name = name;
  return m;
}

export function instanced(geo: THREE.BufferGeometry, mat: THREE.Material, matrices: THREE.Matrix4[], name?: string) {
  const im = new THREE.InstancedMesh(geo, mat, matrices.length);
  matrices.forEach((m, i) => im.setMatrixAt(i, m));
  im.instanceMatrix.needsUpdate = true;
  im.castShadow = true;
  im.receiveShadow = true;
  im.computeBoundingBox();
  im.computeBoundingSphere();
  if (name) im.name = name;
  return im;
}

export function group(name: string, ...children: THREE.Object3D[]) {
  const g = new THREE.Group();
  g.name = name;
  children.forEach((c) => g.add(c));
  return g;
}

/** Dispose every geometry under an object (materials are shared → see materials.ts). */
export function disposeObject(root: THREE.Object3D) {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.geometry) m.geometry.dispose();
    if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose();
  });
}

export const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
