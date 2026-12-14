/**
 * .glb / .gltf mesh mapper.
 *
 * Binds nodes of an external model (photogrammetry scan, CAD export, artist
 * model) to part ids of the assembly tree so they inherit selection, explode,
 * ghost, clipping and teardown behaviour.
 *
 * Mapping sources, in priority order:
 *   1. explicit JSON map { "<gltf node name>": "<part id>" }
 *      (e.g. /public/models/cbr600rr.mapping.json)
 *   2. node.userData.partId / extras.partId set in Blender (Custom Properties)
 *   3. heuristics: node name contains a part id, a Honda part number, or
 *      shares ≥ 60 % of tokens with the part name.
 *
 * Units: the viewer is 1 unit = 1 mm. Exports in metres (Blender default) need
 * scale 1000 — detectScale() guesses from the bounding box (a bike is ~2 m long).
 */
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { PartDef } from "@/data/cbr600rr/types";

export interface GlbMapResult {
  map: Record<string, string>; // node name → part id
  unmatchedNodes: string[];
  unmappedParts: string[];
  scale: number;
}

const tok = (s: string) => new Set(s.toLowerCase().replace(/[^a-z0-9]+/g, " ").split(" ").filter((t) => t.length > 2));

export function guessPartForNode(name: string, parts: PartDef[]): string | null {
  const n = name.toLowerCase();
  const direct = parts.filter((p) => n.includes(p.id.toLowerCase())).sort((a, b) => b.id.length - a.id.length)[0];
  if (direct) return direct.id;
  const pnHit = parts.find((p) => p.partNumber && n.replace(/[^a-z0-9]/g, "").includes(p.partNumber.toLowerCase()));
  if (pnHit) return pnHit.id;
  const A = tok(name);
  let best: string | null = null;
  let score = 0;
  parts.forEach((p) => {
    const B = tok(`${p.name} ${p.hondaName ?? ""}`);
    let k = 0;
    A.forEach((t) => B.has(t) && k++);
    const s = A.size ? k / A.size : 0;
    if (s > score) {
      score = s;
      best = p.id;
    }
  });
  return score >= 0.6 ? best : null;
}

/** Bike ≈ 2,010 mm long: metres → 1000, centimetres → 10, mm → 1. */
export function detectScale(root: THREE.Object3D) {
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const len = Math.max(size.x, size.y, size.z);
  if (len > 0 && len < 10) return 1000;
  if (len >= 10 && len < 500) return 10;
  return 1;
}

export function buildGlbMap(root: THREE.Object3D, parts: PartDef[], explicit: Record<string, string> = {}): GlbMapResult {
  const map: Record<string, string> = {};
  const unmatched: string[] = [];
  const ex = Object.fromEntries(Object.entries(explicit).map(([k, v]) => [THREE.PropertyBinding.sanitizeNodeName(k), v]));
  root.traverse((o) => {
    if (o === root) return;
    if (!(o as THREE.Mesh).isMesh && o.children.length === 0) return;
    if (!o.name) return;
    const byExplicit = ex[o.name] ?? explicit[o.name];
    const byExtras = (o.userData?.partId as string | undefined) ?? undefined;
    const id = byExplicit ?? byExtras ?? guessPartForNode(o.name, parts);
    if (id && parts.some((p) => p.id === id)) {
      // map the highest node only (children inherit through traversal)
      let anc = o.parent;
      while (anc && !map[anc.name]) anc = anc.parent;
      if (!anc) map[o.name] = id;
    } else if ((o as THREE.Mesh).isMesh) unmatched.push(o.name);
  });
  const used = new Set(Object.values(map));
  return { map, unmatchedNodes: unmatched, unmappedParts: parts.filter((p) => !used.has(p.id)).map((p) => p.id), scale: detectScale(root) };
}

export async function loadGlb(url: string): Promise<THREE.Group> {
  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync(url);
  return gltf.scene;
}

/** Split a loaded scene into one Object3D per part id (re-parented clones keep world transforms). */
export function splitByPart(root: THREE.Object3D, map: Record<string, string>, scale: number, matrix?: number[]) {
  if (matrix) {
    root.updateMatrix();
    const own = root.matrix.clone();
    root.matrixAutoUpdate = false;
    root.matrix.fromArray(matrix).multiply(own);
  } else root.scale.setScalar(scale);
  root.updateMatrixWorld(true);
  const byPart: Record<string, THREE.Group> = {};
  Object.entries(map).forEach(([nodeName, partId]) => {
    const node = root.getObjectByName(nodeName);
    if (!node) return;
    const g = (byPart[partId] ??= new THREE.Group());
    g.name = partId;
    const clone = node.clone(true);
    node.matrixWorld.decompose(clone.position, clone.quaternion, clone.scale);
    g.add(clone);
  });
  return byPart;
}
