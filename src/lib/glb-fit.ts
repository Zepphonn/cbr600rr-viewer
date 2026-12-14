/**
 * Fit an external bike model (Sketchfab, artist or scan export) into bike space
 * at 1:1 scale, then bind each of its meshes to the CAD part it overlaps.
 *
 *   1. Orientation: glTF is +Y up. The long horizontal axis (X or Z) becomes
 *      bike +X. "Forward" is the end where the highest point sits (windscreen
 *      and mirrors are higher than the tail tip on a PC40). Override with
 *      `forward` in cbr600rr.fit.json when a model breaks that rule.
 *   2. Scale: overall length → PC40_SPECS.chassis.lengthMm (2,010 mm [SPEC]).
 *   3. Position: tyres on y = 0, centred on z = 0, and the model's length
 *      centred on the CAD bike's own length centre.
 *   4. Binding: each mesh goes to the explicit mapping first, then to the
 *      exterior CAD part whose box it overlaps most (fairings, tank, seat,
 *      tail, wheels, fork, frame, swingarm, exhaust, lights…). Engine internals
 *      are never candidates, so they stay procedural.
 */
import * as THREE from "three";
import { PC40_SPECS } from "@/data/cbr600rr/specs";

export type Axis = "+x" | "-x" | "+z" | "-z";

export interface FitConfig {
  /** Model axis pointing to the bike's front. Omit to auto-detect. */
  forward?: Axis;
  /** Target overall length in mm (default: SPEC length). */
  lengthMm?: number;
  /** Extra offset in mm after fitting, bike space. */
  offset?: [number, number, number];
}

export interface FitResult {
  matrix: THREE.Matrix4;
  forward: Axis;
  modelLength: number;
  scale: number;
}

/** CAD x-range of the bike from front tyre to tail tip: used to centre the model. */
export const CAD_X_RANGE: [number, number] = [-1006, 988];

function worldBox(root: THREE.Object3D, m?: THREE.Matrix4) {
  const box = new THREE.Box3();
  const v = new THREE.Vector3();
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const pos = mesh.geometry.attributes.position;
    const step = Math.max(1, Math.floor(pos.count / 4000));
    for (let i = 0; i < pos.count; i += step) {
      v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
      if (m) v.applyMatrix4(m);
      box.expandByPoint(v);
    }
  });
  return box;
}

function highestPoint(root: THREE.Object3D) {
  let best = new THREE.Vector3(0, -Infinity, 0);
  const v = new THREE.Vector3();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const pos = mesh.geometry.attributes.position;
    const step = Math.max(1, Math.floor(pos.count / 4000));
    for (let i = 0; i < pos.count; i += step) {
      v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
      if (v.y > best.y) best = v.clone();
    }
  });
  return best;
}

/** Rotation that turns the model's `forward` axis into +X (about Y). */
function rotationFor(forward: Axis) {
  const angle = { "+x": 0, "-x": Math.PI, "+z": Math.PI / 2, "-z": -Math.PI / 2 }[forward];
  return new THREE.Matrix4().makeRotationY(angle);
}

export function fitModel(root: THREE.Object3D, cfg: FitConfig = {}): FitResult {
  const box0 = worldBox(root);
  const size = box0.getSize(new THREE.Vector3());
  let forward = cfg.forward;
  if (!forward) {
    const centre = box0.getCenter(new THREE.Vector3());
    const top = highestPoint(root);
    forward = size.x >= size.z ? (top.x >= centre.x ? "+x" : "-x") : top.z >= centre.z ? "+z" : "-z";
  }
  const rot = rotationFor(forward);
  const box1 = worldBox(root, rot);
  const len = box1.max.x - box1.min.x;
  const target = cfg.lengthMm ?? PC40_SPECS.chassis.lengthMm;
  const scale = len > 0 ? target / len : 1;
  const sm = new THREE.Matrix4().makeScale(scale, scale, scale).multiply(rot);
  const box2 = worldBox(root, sm);
  const cadMid = (CAD_X_RANGE[0] + CAD_X_RANGE[1]) / 2;
  const t = new THREE.Vector3(cadMid - (box2.min.x + box2.max.x) / 2, -box2.min.y, -(box2.min.z + box2.max.z) / 2);
  if (cfg.offset) t.add(new THREE.Vector3(...cfg.offset));
  const matrix = new THREE.Matrix4().makeTranslation(t.x, t.y, t.z).multiply(sm);
  return { matrix, forward, modelLength: len, scale };
}

export interface CandidateBox {
  id: string;
  box: THREE.Box3;
  /** Sampled surface points of the CAD part in bike space (x, y, z, …), for nearest-surface binding. */
  points?: Float32Array;
}

/** Spatial hash of CAD surface points → candidate index, for nearest-surface lookups. */
class PointGrid {
  private cells = new Map<string, number[]>(); // flat [x, y, z, candidate, …]
  constructor(private cell: number) {}
  private key(x: number, y: number, z: number) {
    return `${Math.floor(x / this.cell)},${Math.floor(y / this.cell)},${Math.floor(z / this.cell)}`;
  }
  add(x: number, y: number, z: number, ci: number) {
    const k = this.key(x, y, z);
    let a = this.cells.get(k);
    if (!a) this.cells.set(k, (a = []));
    a.push(x, y, z, ci);
  }
  /** Candidate index of the nearest point within `rings` cells, or -1. */
  nearest(p: THREE.Vector3, rings: number) {
    const cx = Math.floor(p.x / this.cell);
    const cy = Math.floor(p.y / this.cell);
    const cz = Math.floor(p.z / this.cell);
    let best = -1;
    let bd = Infinity;
    for (let r = 0; r <= rings; r++) {
      for (let i = -r; i <= r; i++)
        for (let j = -r; j <= r; j++)
          for (let k = -r; k <= r; k++) {
            if (Math.max(Math.abs(i), Math.abs(j), Math.abs(k)) !== r) continue;
            const a = this.cells.get(`${cx + i},${cy + j},${cz + k}`);
            if (!a) continue;
            for (let q = 0; q < a.length; q += 4) {
              const d = (a[q] - p.x) ** 2 + (a[q + 1] - p.y) ** 2 + (a[q + 2] - p.z) ** 2;
              if (d < bd) {
                bd = d;
                best = a[q + 3];
              }
            }
          }
      // anything found within ring r is at most (r+1)·cell away; one more ring settles ties
      if (best >= 0 && Math.sqrt(bd) <= r * this.cell) break;
    }
    return best;
  }
}

/**
 * Bind unmapped meshes to the CAD part they overlap most (by share of the mesh's
 * own box volume). Meshes overlapping nothing go to the nearest candidate centre.
 * Returns node name → part id for every mesh that was bound.
 */
export function spatialMap(root: THREE.Object3D, fit: THREE.Matrix4, candidates: CandidateBox[], already: Record<string, string> = {}) {
  const out: Record<string, string> = {};
  root.updateMatrixWorld(true);
  const isMapped = (o: THREE.Object3D | null): boolean => {
    for (let a = o; a; a = a.parent) if (already[a.name]) return true;
    return false;
  };
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || !mesh.name || isMapped(mesh)) return;
    const b = worldBox(mesh, fit);
    if (b.isEmpty()) return;
    const vol = (bb: THREE.Box3) => {
      const s = bb.getSize(new THREE.Vector3());
      return Math.max(s.x, 1) * Math.max(s.y, 1) * Math.max(s.z, 1);
    };
    let best: string | null = null;
    let bestScore = 0;
    for (const c of candidates) {
      const inter = b.clone().intersect(c.box);
      if (inter.isEmpty()) continue;
      // overlap relative to both boxes, so a small mesh isn't swallowed by the frame
      const score = vol(inter) / Math.sqrt(vol(b) * vol(c.box));
      if (score > bestScore) {
        bestScore = score;
        best = c.id;
      }
    }
    if (!best) {
      const ctr = b.getCenter(new THREE.Vector3());
      let d = Infinity;
      for (const c of candidates) {
        const dd = c.box.distanceToPoint(ctr);
        if (dd < d) {
          d = dd;
          best = c.id;
        }
      }
    }
    if (best) out[mesh.name] = best;
  });
  return out;
}

/** Subsystems a visual model normally covers. Engine internals stay procedural. */
export const EXTERIOR_SUBSYSTEMS = new Set(["bodywork", "wheels", "suspension", "brakes", "frame", "exhaust", "drivetrain"]);
/** Extra exterior parts outside those subsystems (lights, tank, cooling face). */
export const EXTERIOR_EXTRA = new Set(["fuel_tank", "headlight", "taillight", "radiator", "instrument_cluster", "generator_cover", "right_crankcase_cover"]);

/**
 * Cut fused meshes (typical of 3D scans and one-piece game models) into one
 * mesh per CAD part. Each triangle goes to the CAD part with the nearest surface
 * point to its centre (within ~200 mm); failing that, to the tightest box that
 * contains it, else to the nearest box.
 * Works in bike space through `fit`. Meshes already in `already` are kept whole.
 * Returns a new Group in model space (same transform as `root`) whose meshes are
 * named "<partId>__<n>", plus the matching node → part map.
 */
export function splitFusedMeshes(root: THREE.Object3D, fit: THREE.Matrix4, candidates: CandidateBox[], already: Record<string, string> = {}) {
  root.updateMatrixWorld(true);
  const out = new THREE.Group();
  out.name = "fitted-model";
  const map: Record<string, string> = {};
  const counts: Record<string, number> = {};
  const vols = candidates.map((c) => {
    const s = c.box.getSize(new THREE.Vector3());
    return s.x * s.y * s.z;
  });
  const grid = new PointGrid(40);
  candidates.forEach((c, i) => {
    const pts = c.points;
    if (pts) for (let q = 0; q < pts.length; q += 3) grid.add(pts[q], pts[q + 1], pts[q + 2], i);
  });
  const pick = (p: THREE.Vector3) => {
    // nearest CAD surface within ~200 mm, else the tightest box containing the point
    const near = grid.nearest(p, 5);
    if (near >= 0) return near;
    let best = -1;
    let bestVol = Infinity;
    candidates.forEach((c, i) => {
      if (c.box.containsPoint(p) && vols[i] < bestVol) {
        bestVol = vols[i];
        best = i;
      }
    });
    if (best >= 0) return best;
    let d = Infinity;
    candidates.forEach((c, i) => {
      const dd = c.box.distanceToPoint(p);
      if (dd < d) {
        d = dd;
        best = i;
      }
    });
    return best;
  };
  const isMapped = (o: THREE.Object3D | null) => {
    for (let a = o; a; a = a.parent) if (already[a.name]) return already[a.name];
    return null;
  };
  const meshes: THREE.Mesh[] = [];
  root.traverse((o) => (o as THREE.Mesh).isMesh && meshes.push(o as THREE.Mesh));
  const toBike = new THREE.Matrix4();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  for (const mesh of meshes) {
    const keep = isMapped(mesh);
    const name = (id: string) => `${id}__${(counts[id] = (counts[id] ?? 0) + 1)}`;
    if (keep) {
      const clone = mesh.clone();
      mesh.matrixWorld.decompose(clone.position, clone.quaternion, clone.scale);
      clone.name = name(keep);
      map[clone.name] = keep;
      out.add(clone);
      continue;
    }
    const src = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry;
    const pos = src.attributes.position;
    toBike.multiplyMatrices(fit, mesh.matrixWorld);
    // material groups (multi-material meshes) keep their material per triangle
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const triMat = new Int32Array(pos.count / 3);
    if (src.groups.length) src.groups.forEach((g) => triMat.fill(g.materialIndex ?? 0, g.start / 3, (g.start + g.count) / 3));
    const buckets = new Map<string, number[]>(); // "<cand>|<mat>" → triangle indices
    for (let t = 0; t < pos.count / 3; t++) {
      a.fromBufferAttribute(pos, t * 3).applyMatrix4(toBike);
      b.fromBufferAttribute(pos, t * 3 + 1).applyMatrix4(toBike);
      c.fromBufferAttribute(pos, t * 3 + 2).applyMatrix4(toBike);
      const ci = pick(a.add(b).add(c).multiplyScalar(1 / 3));
      const key = `${ci}|${triMat[t]}`;
      let arr = buckets.get(key);
      if (!arr) buckets.set(key, (arr = []));
      arr.push(t);
    }
    buckets.forEach((tris, key) => {
      const [ci, mi] = key.split("|").map(Number);
      const g = new THREE.BufferGeometry();
      for (const attrName of Object.keys(src.attributes)) {
        const attr = src.attributes[attrName] as THREE.BufferAttribute;
        const n = attr.itemSize;
        const arr = new (attr.array.constructor as Float32ArrayConstructor)(tris.length * 3 * n);
        tris.forEach((t, k) => arr.set((attr.array as Float32Array).subarray(t * 3 * n, t * 3 * n + 3 * n), k * 3 * n));
        g.setAttribute(attrName, new THREE.BufferAttribute(arr, n, attr.normalized));
      }
      const id = candidates[ci].id;
      const m = new THREE.Mesh(g, mats[mi] ?? mats[0]);
      mesh.matrixWorld.decompose(m.position, m.quaternion, m.scale);
      m.name = name(id);
      map[m.name] = id;
      out.add(m);
    });
    if (src !== mesh.geometry) src.dispose();
  }
  return { root: out, map };
}
