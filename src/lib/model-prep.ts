/**
 * One-call pipeline for an external bike model:
 *   load → fit to 1:1 bike space (glb-fit) → explicit / extras / name mapping
 *   (glb-mapper) → cut fused meshes per CAD part by position → binding.
 * Prepared scenes are cached by URL (outside the store, which only holds plain data).
 */
import * as THREE from "three";
import type { PartDef } from "@/data/cbr600rr/types";
import { CAD_BUILDERS } from "@/cad/registry";
import { disposeObject } from "@/cad/util";
import { buildGlbMap, loadGlb } from "./glb-mapper";
import { fitModel, splitFusedMeshes, EXTERIOR_SUBSYSTEMS, EXTERIOR_EXTRA, type CandidateBox, type FitConfig } from "./glb-fit";

/** Engine outer casings: the model's shell replaces them; internals stay CAD. */
const CASINGS = new Set(["valve_cover", "cylinder_head", "upper_crankcase", "lower_crankcase", "oil_pan", "starter_motor", "water_pump"]);

export const isExteriorPart = (p: PartDef) => EXTERIOR_SUBSYSTEMS.has(p.subsystem) || EXTERIOR_EXTRA.has(p.id) || CASINGS.has(p.id);

const prepared = new Map<string, THREE.Group>();
export const preparedModel = (url: string) => prepared.get(url) ?? null;

function candidateBoxes(parts: PartDef[]): CandidateBox[] {
  const out: CandidateBox[] = [];
  const v = new THREE.Vector3();
  const m = new THREE.Matrix4();
  for (const p of parts) {
    if (!isExteriorPart(p)) continue;
    const build = CAD_BUILDERS[p.builder];
    if (!build) continue;
    const o = build();
    o.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(o);
    const pts: number[] = [];
    o.traverse((c) => {
      const mesh = c as THREE.Mesh;
      if (!mesh.isMesh) return;
      const pos = mesh.geometry.attributes.position;
      const inst = mesh as THREE.InstancedMesh;
      const mats = inst.isInstancedMesh
        ? Array.from({ length: inst.count }, (_, i) => (inst.getMatrixAt(i, m), new THREE.Matrix4().multiplyMatrices(mesh.matrixWorld, m)))
        : [mesh.matrixWorld];
      const step = Math.max(1, Math.floor((pos.count * mats.length) / 6000));
      for (const M of mats) for (let i = 0; i < pos.count; i += step) {
        v.fromBufferAttribute(pos, i).applyMatrix4(M);
        pts.push(v.x, v.y, v.z);
      }
    });
    disposeObject(o);
    if (!box.isEmpty()) out.push({ id: p.id, box, points: new Float32Array(pts) });
  }
  return out;
}

async function optionalJson<T>(url: string): Promise<T | null> {
  try {
    const r = await fetch(url);
    if (!r.ok) return null;
    return (await r.json()) as T;
  } catch {
    return null;
  }
}

export interface PreparedBinding {
  url: string;
  map: Record<string, string>;
  matrix: number[];
  scale: number;
  hideIds: string[];
  report: string;
}

/** public/models/models.json: which model loads at start-up, and its optional side files. */
export interface ModelManifest {
  default: null | { url: string; mapping?: string; fit?: string; credit?: string };
}

export async function readManifest(): Promise<ModelManifest["default"]> {
  return (await optionalJson<ModelManifest>("/models/models.json"))?.default ?? null;
}

/**
 * @param explicit node → part map (overrides), or a URL to such a JSON file.
 * @param fitCfg orientation / length overrides, or a URL to such a JSON file.
 */
export async function prepareModel(url: string, parts: PartDef[], explicit?: Record<string, string> | string, fitCfg?: FitConfig | string): Promise<PreparedBinding> {
  const ex = typeof explicit === "string" ? ((await optionalJson<Record<string, string>>(explicit)) ?? {}) : (explicit ?? {});
  const fc = typeof fitCfg === "string" ? ((await optionalJson<FitConfig>(fitCfg)) ?? {}) : (fitCfg ?? {});
  const scene = await loadGlb(url);
  // Scans and game exports often have open shells or flipped faces: draw both sides.
  scene.traverse((o) => {
    const m = (o as THREE.Mesh).material;
    (Array.isArray(m) ? m : m ? [m] : []).forEach((mm) => (mm.side = THREE.DoubleSide));
  });
  const fit = fitModel(scene, fc);
  const named = buildGlbMap(scene, parts, ex).map; // explicit, Blender extras, name heuristics
  const { root, map } = splitFusedMeshes(scene, fit.matrix, candidateBoxes(parts), named);
  // hide a CAD part only when the model really covers it (≥ 0.5 % of the model's triangles)
  const tris: Record<string, number> = {};
  let total = 0;
  root.children.forEach((m) => {
    const g = (m as THREE.Mesh).geometry;
    const n = g ? (g.index ? g.index.count : g.attributes.position.count) / 3 : 0;
    tris[map[m.name]] = (tris[map[m.name]] ?? 0) + n;
    total += n;
  });
  const hideIds = Object.keys(tris).filter((id) => tris[id] >= total * 0.005);
  const old = prepared.get(url);
  if (old) disposeObject(old);
  prepared.set(url, root);
  const report =
    `Fitted to ${Math.round(fit.modelLength * fit.scale)} mm long (×${fit.scale.toPrecision(4)}, front = model ${fit.forward}). ` +
    `${Object.keys(named).length} nodes matched by name, ${root.children.length} pieces bound to ${Object.keys(tris).length} parts; ` +
    `CAD hidden for ${hideIds.length} parts the model covers. ${Math.round(total).toLocaleString()} triangles.`;
  return { url, map, matrix: fit.matrix.toArray(), scale: fit.scale, hideIds, report };
}
