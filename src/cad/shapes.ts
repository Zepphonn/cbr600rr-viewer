/**
 * Mechanical profile generators: gears, sprockets, cam lobes, helices,
 * superellipse lofts. All pure functions returning THREE geometry/shapes.
 */
import * as THREE from "three";
import { extrude, mergeSimple, type V3 } from "./util";

/** Involute-ish spur gear outline with optional bore & lightening holes. */
export function gearShape(rRoot: number, rTip: number, teeth: number, bore = 0, holes = 0, holeR = 0, holePCD = 0) {
  const s = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a = i * step;
    const pts: [number, number][] = [
      [rRoot, a],
      [rRoot, a + step * 0.12],
      [rTip, a + step * 0.3],
      [rTip, a + step * 0.52],
      [rRoot, a + step * 0.7],
    ];
    pts.forEach(([r, ang], j) => {
      const x = Math.cos(ang) * r;
      const y = Math.sin(ang) * r;
      if (i === 0 && j === 0) s.moveTo(x, y);
      else s.lineTo(x, y);
    });
  }
  s.closePath();
  if (bore > 0) {
    const h = new THREE.Path();
    h.absarc(0, 0, bore, 0, Math.PI * 2, true);
    s.holes.push(h);
  }
  for (let i = 0; i < holes; i++) {
    const a = (i / holes) * Math.PI * 2;
    const h = new THREE.Path();
    h.absarc(Math.cos(a) * holePCD, Math.sin(a) * holePCD, holeR, 0, Math.PI * 2, true);
    s.holes.push(h);
  }
  return s;
}

/** Chain sprocket outline for #525 chain (roller Ø 10.16 mm). */
export function sprocketShape(teeth: number, pitchR: number, bore: number, holes = 0, holeR = 0, holePCD = 0) {
  const s = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;
  const rollerR = 5.2;
  const tipR = pitchR + 5.5;
  for (let i = 0; i < teeth; i++) {
    const a = i * step;
    // seat (concave) between teeth
    const seatC = [Math.cos(a) * pitchR, Math.sin(a) * pitchR];
    const seg = 7;
    for (let k = 0; k <= seg; k++) {
      // sweep from the trailing tangent, through the inward-pointing seat, to the leading tangent
      const ang = a - Math.PI / 2 - (k / seg) * Math.PI;
      const x = seatC[0] + Math.cos(ang) * rollerR;
      const y = seatC[1] + Math.sin(ang) * rollerR;
      if (i === 0 && k === 0) s.moveTo(x, y);
      else s.lineTo(x, y);
    }
    const tipA = a + step / 2;
    s.lineTo(Math.cos(tipA - step * 0.12) * tipR, Math.sin(tipA - step * 0.12) * tipR);
    s.lineTo(Math.cos(tipA + step * 0.12) * tipR, Math.sin(tipA + step * 0.12) * tipR);
  }
  s.closePath();
  const h = new THREE.Path();
  h.absarc(0, 0, bore, 0, Math.PI * 2, true);
  s.holes.push(h);
  for (let i = 0; i < holes; i++) {
    const a = (i / holes) * Math.PI * 2 + Math.PI / holes;
    const hp = new THREE.Path();
    // tear-drop lightening slot
    const c = [Math.cos(a) * holePCD, Math.sin(a) * holePCD];
    hp.absarc(c[0], c[1], holeR, 0, Math.PI * 2, true);
    s.holes.push(hp);
  }
  return s;
}

/** Cam lobe: base circle + lift nose. */
export function camLobeShape(baseR: number, lift: number, dwell = 0.9) {
  const s = new THREE.Shape();
  const n = 72;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const d = Math.cos(a);
    const r = d > Math.cos(dwell) ? baseR + lift * Math.pow((d - Math.cos(dwell)) / (1 - Math.cos(dwell)), 1.6) : baseR;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    i ? s.lineTo(x, y) : s.moveTo(x, y);
  }
  s.closePath();
  return s;
}

/** Compression/valve spring helix along +Y starting at y=0. */
export function helixGeometry(coilR: number, wireR: number, length: number, turns: number, segPerTurn = 24) {
  const pts: THREE.Vector3[] = [];
  const n = Math.ceil(turns * segPerTurn);
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = t * turns * Math.PI * 2;
    // closed & ground ends: flatten pitch over first/last 0.75 turn
    const endT = 0.75 / turns;
    let y: number;
    if (t < endT) y = (t / endT) * wireR * 2;
    else if (t > 1 - endT) y = length - ((1 - t) / endT) * wireR * 2;
    else y = wireR * 2 + ((t - endT) / (1 - 2 * endT)) * (length - wireR * 4);
    pts.push(new THREE.Vector3(Math.cos(a) * coilR, y, Math.sin(a) * coilR));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, n * 2, wireR, 8, false);
}

/** Point on a superellipse cross-section in the Y-Z plane. θ=90° top, 0° = +Z (right). */
export function superPoint(theta: number, cy: number, cz: number, hy: number, hz: number, n: number): [number, number] {
  const s = Math.sin(theta);
  const c = Math.cos(theta);
  const e = 2 / n;
  return [cy + hy * Math.sign(s) * Math.pow(Math.abs(s), e), cz + hz * Math.sign(c) * Math.pow(Math.abs(c), e)];
}

export interface Section {
  x: number;
  cy: number;
  cz?: number;
  hy: number;
  hz: number;
  n?: number;
}

/**
 * Loft a skin through superellipse sections placed along X.
 * a0..a1: arc range in degrees (full = 0..360 for closed).
 */
export function loftSections(sections: Section[], a0: number, a1: number, ring = 40, capEnds = false) {
  const closed = Math.abs(a1 - a0) >= 360;
  const rings: V3[][] = sections.map((sec) => {
    const pts: V3[] = [];
    const count = closed ? ring : ring + 1;
    for (let i = 0; i < count; i++) {
      const th = ((a0 + ((a1 - a0) * i) / ring) * Math.PI) / 180;
      const [y, z] = superPoint(th, sec.cy, sec.cz ?? 0, sec.hy, sec.hz, sec.n ?? 2.6);
      pts.push([sec.x, y, z]);
    }
    return pts;
  });
  return loftRings(rings, closed, capEnds);
}

/** Skin arbitrary 3D rings (equal point counts). */
export function loftRings(rings: V3[][], closed: boolean, capEnds = false) {
  const cols = rings[0].length;
  const pos: number[] = [];
  const idx: number[] = [];
  rings.forEach((r) => r.forEach((p) => pos.push(...p)));
  const segs = closed ? cols : cols - 1;
  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < segs; j++) {
      const a = i * cols + j;
      const b = i * cols + ((j + 1) % cols);
      const c = (i + 1) * cols + j;
      const d = (i + 1) * cols + ((j + 1) % cols);
      idx.push(a, c, b, b, c, d);
    }
  }
  if (capEnds && closed) {
    [0, rings.length - 1].forEach((ri, k) => {
      const centre = rings[ri].reduce((acc, p) => [acc[0] + p[0] / cols, acc[1] + p[1] / cols, acc[2] + p[2] / cols], [0, 0, 0] as V3);
      const ci = pos.length / 3;
      pos.push(...centre);
      for (let j = 0; j < cols; j++) {
        const a = ri * cols + j;
        const b = ri * cols + ((j + 1) % cols);
        if (k === 0) idx.push(ci, b, a);
        else idx.push(ci, a, b);
      }
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Interpolate a list of sections (Catmull-Rom on each parameter) for smoother lofts. */
export function refineSections(secs: Section[], perSpan = 4): Section[] {
  const keys: (keyof Section)[] = ["x", "cy", "cz", "hy", "hz", "n"];
  const out: Section[] = [];
  for (let i = 0; i < secs.length - 1; i++) {
    for (let k = 0; k < perSpan; k++) {
      const t = k / perSpan;
      const p0 = secs[Math.max(i - 1, 0)];
      const p1 = secs[i];
      const p2 = secs[i + 1];
      const p3 = secs[Math.min(i + 2, secs.length - 1)];
      const s: Partial<Section> = {};
      keys.forEach((key) => {
        const v0 = (p0[key] as number) ?? (key === "n" ? 2.6 : 0);
        const v1 = (p1[key] as number) ?? (key === "n" ? 2.6 : 0);
        const v2 = (p2[key] as number) ?? (key === "n" ? 2.6 : 0);
        const v3 = (p3[key] as number) ?? (key === "n" ? 2.6 : 0);
        const t2 = t * t;
        const t3 = t2 * t;
        (s as Record<string, number>)[key] =
          0.5 * (2 * v1 + (-v0 + v2) * t + (2 * v0 - 5 * v1 + 4 * v2 - v3) * t2 + (-v0 + 3 * v1 - 3 * v2 + v3) * t3);
      });
      out.push(s as Section);
    }
  }
  out.push(secs[secs.length - 1]);
  return out;
}

/** Annular sector (caliper bodies, chain guards) in XY. */
export function annularSector(r0: number, r1: number, a0: number, a1: number, segs = 24) {
  const s = new THREE.Shape();
  for (let i = 0; i <= segs; i++) {
    const a = a0 + ((a1 - a0) * i) / segs;
    const x = Math.cos(a) * r1;
    const y = Math.sin(a) * r1;
    i ? s.lineTo(x, y) : s.moveTo(x, y);
  }
  for (let i = segs; i >= 0; i--) {
    const a = a0 + ((a1 - a0) * i) / segs;
    s.lineTo(Math.cos(a) * r0, Math.sin(a) * r0);
  }
  s.closePath();
  return s;
}

/** Drilled brake rotor ring + floating bobbin hole pattern. */
export function rotorShape(rOut: number, rIn: number, drillRows: number[], drillCount: number, drillR: number, bobbins: number, bobbinR: number) {
  const s = new THREE.Shape();
  s.absarc(0, 0, rOut, 0, Math.PI * 2, false);
  const inner = new THREE.Path();
  // inner edge with bobbin tabs
  const n = bobbins * 16;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const phase = ((a / (Math.PI * 2)) * bobbins) % 1;
    const tab = Math.abs(phase - 0.5) < 0.18 ? -bobbinR * 1.6 : 0;
    const r = rIn + tab;
    const x = Math.cos(-a) * r;
    const y = Math.sin(-a) * r;
    i ? inner.lineTo(x, y) : inner.moveTo(x, y);
  }
  s.holes.push(inner);
  drillRows.forEach((rr, row) => {
    for (let i = 0; i < drillCount; i++) {
      const a = ((i + row * 0.5) / drillCount) * Math.PI * 2;
      const h = new THREE.Path();
      h.absarc(Math.cos(a) * rr, Math.sin(a) * rr, drillR, 0, Math.PI * 2, true);
      s.holes.push(h);
    }
  });
  return s;
}

/** Flat plate (shape) extruded and oriented in a plane defined by its normal. */
export function plate(shape: THREE.Shape, thickness: number, normal: V3, pos: V3, bevel = 0.6) {
  const g = extrude(shape, thickness, bevel);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...normal).normalize());
  g.applyQuaternion(q);
  g.translate(...pos);
  return g;
}

export { mergeSimple };

// ---- Creased panel lofts (bodywork) -------------------------------------------

/** A profile point: [y, z] or [y, z, dx] where dx shifts that point along X. */
export type ProfilePt = [number, number] | [number, number, number];
/** A cross-section of a panel at station x. Every profile of a panel has the same point count. */
export interface Profile {
  x: number;
  pts: ProfilePt[];
}

function cr(a: number, b: number, c: number, d: number, t: number) {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3);
}

/** Uniform Catmull-Rom through `pts` (ends clamped), `per` samples per span. */
export function catmullPolyline(pts: V3[], per: number): V3[] {
  if (pts.length < 2) return pts.slice();
  const out: V3[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(i - 1, 0)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(i + 2, pts.length - 1)];
    for (let k = 0; k < per; k++) {
      const t = k / per;
      out.push([cr(p0[0], p1[0], p2[0], p3[0], t), cr(p0[1], p1[1], p2[1], p3[1], t), cr(p0[2], p1[2], p2[2], p3[2], t)]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

function mirrorGeometryZ(g: THREE.BufferGeometry) {
  const m = g.clone();
  m.scale(1, 1, -1);
  const idx = m.index!;
  for (let i = 0; i < idx.count; i += 3) {
    const a = idx.getX(i + 1);
    idx.setX(i + 1, idx.getX(i + 2));
    idx.setX(i + 2, a);
  }
  m.computeVertexNormals();
  return m;
}

/**
 * Loft a body panel through cross-section profiles, keeping sharp feature lines.
 * Points listed in `creases` split the panel into strips: each strip is smooth
 * (Catmull-Rom across and along) but strips do not share vertices, so the
 * shading breaks at a crease the way a pressed or moulded edge does.
 * With `mirror`, each strip also gets its z-mirrored twin (for symmetric parts
 * modelled as the right half). Returns one geometry per strip.
 */
export function creasedLoft(
  profiles: Profile[],
  creases: number[] = [],
  opts: { along?: number; across?: number; mirror?: boolean } = {},
): THREE.BufferGeometry[] {
  const along = opts.along ?? 6;
  const across = opts.across ?? 6;
  const n = profiles[0].pts.length;
  const cols: V3[][] = [];
  for (let j = 0; j < n; j++) {
    const line: V3[] = profiles.map((p) => {
      const q = p.pts[j];
      return [p.x + (q[2] ?? 0), q[0], q[1]];
    });
    cols.push(catmullPolyline(line, along));
  }
  const rows = cols[0].length;
  const breaks = [0, ...creases.filter((c) => c > 0 && c < n - 1).sort((a, b) => a - b), n - 1];
  const strips: THREE.BufferGeometry[] = [];
  for (let s = 0; s < breaks.length - 1; s++) {
    const rings: V3[][] = [];
    for (let r = 0; r < rows; r++) {
      const seg: V3[] = [];
      for (let j = breaks[s]; j <= breaks[s + 1]; j++) seg.push(cols[j][r]);
      rings.push(catmullPolyline(seg, across));
    }
    const g = loftRings(rings, false);
    strips.push(opts.mirror ? mergeSimple([g, mirrorGeometryZ(g)]) : g);
  }
  return strips;
}

/** Slice a panel's profiles to the points first..last (inclusive), optionally pushed outward. */
export function sliceProfiles(profiles: Profile[], first: number, last: number, offset = 0): Profile[] {
  return profiles.map((p) => ({
    x: p.x,
    pts: p.pts.slice(first, last + 1).map((q) => [q[0] + offset * 0.3, q[1] + offset, (q[2] ?? 0) + offset] as ProfilePt),
  }));
}
