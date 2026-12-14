/**
 * Shared PBR material library. Materials are cached singletons; geometry is
 * disposed per part, materials only via disposeMaterials() on viewer unmount.
 */
import * as THREE from "three";

type Factory = () => THREE.Material;

const factories: Record<string, Factory> = {
  castAluminium: () => new THREE.MeshPhysicalMaterial({ color: 0x9aa0a6, metalness: 0.85, roughness: 0.48, name: "Cast aluminium" }),
  billetAluminium: () => new THREE.MeshPhysicalMaterial({ color: 0xd4d7db, metalness: 1, roughness: 0.22, name: "Billet aluminium" }),
  frameAluminium: () => new THREE.MeshPhysicalMaterial({ color: 0x2a2c30, metalness: 0.7, roughness: 0.42, clearcoat: 0.6, name: "Die-cast Al (black)" }),
  engineBlack: () => new THREE.MeshPhysicalMaterial({ color: 0x1d1e21, metalness: 0.55, roughness: 0.55, name: "Engine case (black)" }),
  magnesiumCover: () => new THREE.MeshPhysicalMaterial({ color: 0x3a3c40, metalness: 0.6, roughness: 0.38, clearcoat: 0.4, name: "Cover (painted)" }),
  steel: () => new THREE.MeshPhysicalMaterial({ color: 0x8c9096, metalness: 1, roughness: 0.32, name: "Steel" }),
  forgedSteel: () => new THREE.MeshPhysicalMaterial({ color: 0x6e7176, metalness: 1, roughness: 0.42, name: "Forged steel" }),
  zincBolt: () => new THREE.MeshPhysicalMaterial({ color: 0xb9bcc2, metalness: 1, roughness: 0.28, name: "Zinc-plated bolt" }),
  stainless: () => new THREE.MeshPhysicalMaterial({ color: 0xc6c9ce, metalness: 1, roughness: 0.18, name: "Stainless" }),
  chrome: () => new THREE.MeshPhysicalMaterial({ color: 0xeeeeee, metalness: 1, roughness: 0.06, name: "Hard chrome" }),
  titaniumHeat: () => new THREE.MeshPhysicalMaterial({ color: 0x8d7f6a, metalness: 1, roughness: 0.35, iridescence: 0.6, name: "Stainless (heat-tinted)" }),
  goldAnodised: () => new THREE.MeshPhysicalMaterial({ color: 0xc8962c, metalness: 1, roughness: 0.25, name: "Gold anodised" }),
  blackAnodised: () => new THREE.MeshPhysicalMaterial({ color: 0x18191b, metalness: 0.9, roughness: 0.3, name: "Black anodised" }),
  redCaliper: () => new THREE.MeshPhysicalMaterial({ color: 0x5b5f66, metalness: 0.8, roughness: 0.35, name: "Caliper (Al)" }),
  rubber: () => new THREE.MeshStandardMaterial({ color: 0x111112, metalness: 0, roughness: 0.92, name: "Rubber" }),
  hose: () => new THREE.MeshStandardMaterial({ color: 0x16171a, metalness: 0, roughness: 0.75, name: "Hose" }),
  plasticBlack: () => new THREE.MeshStandardMaterial({ color: 0x141416, metalness: 0.05, roughness: 0.62, name: "PP plastic" }),
  paintRed: () => new THREE.MeshPhysicalMaterial({ color: 0xb3121b, metalness: 0.25, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.08, name: "Victory Red (paint)" }),
  paintBlack: () => new THREE.MeshPhysicalMaterial({ color: 0x0d0e10, metalness: 0.35, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06, name: "Graphite Black (paint)" }),
  paintWhite: () => new THREE.MeshPhysicalMaterial({ color: 0xeef0f2, metalness: 0.1, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08, name: "Ross White (paint)" }),
  wheelPaint: () => new THREE.MeshPhysicalMaterial({ color: 0x1a1b1d, metalness: 0.5, roughness: 0.35, clearcoat: 0.8, name: "Wheel (painted)" }),
  windscreen: () => new THREE.MeshPhysicalMaterial({ color: 0x5a6670, metalness: 0, roughness: 0.05, transmission: 0.85, thickness: 3, transparent: true, opacity: 0.55, name: "Polycarbonate (smoke)" }),
  lens: () => new THREE.MeshPhysicalMaterial({ color: 0xdde6ee, metalness: 0, roughness: 0.02, transmission: 0.9, thickness: 4, transparent: true, opacity: 0.6, name: "PC lens" }),
  reflector: () => new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 1, roughness: 0.08, name: "Reflector" }),
  ledRed: () => new THREE.MeshStandardMaterial({ color: 0x660000, emissive: 0xff1a1a, emissiveIntensity: 0.6, name: "LED red" }),
  copper: () => new THREE.MeshPhysicalMaterial({ color: 0xb87333, metalness: 1, roughness: 0.35, name: "Copper winding" }),
  radiatorCore: () => new THREE.MeshStandardMaterial({ color: 0x2b2d30, metalness: 0.7, roughness: 0.6, name: "Radiator core" }),
  pcb: () => new THREE.MeshStandardMaterial({ color: 0x2a2a2a, metalness: 0.3, roughness: 0.6, name: "ECU housing" }),
  battery: () => new THREE.MeshStandardMaterial({ color: 0x232527, metalness: 0.1, roughness: 0.55, name: "Battery case" }),
  seatVinyl: () => new THREE.MeshPhysicalMaterial({ color: 0x0f0f10, metalness: 0, roughness: 0.7, sheen: 0.5, name: "Seat vinyl" }),
  carbonFilter: () => new THREE.MeshStandardMaterial({ color: 0xc9a75a, metalness: 0, roughness: 0.9, name: "Filter element" }),
  wire: () => new THREE.MeshStandardMaterial({ color: 0x1a1a1a, metalness: 0.1, roughness: 0.6, name: "Loom" }),
  coolant: () => new THREE.MeshPhysicalMaterial({ color: 0x55c27a, transparent: true, opacity: 0.6, roughness: 0.1, name: "Reservoir (PP)" }),
};

const cache = new Map<string, THREE.Material>();

export type MaterialKey = keyof typeof factories;

export function mat(key: MaterialKey): THREE.Material {
  let m = cache.get(key);
  if (!m) {
    m = factories[key]();
    m.userData.key = key;
    // Lofted skins & thin extrusions are single shells: render both faces.
    m.side = THREE.DoubleSide;
    cache.set(key, m);
  }
  return m;
}

/** Inspection variants (ghost, highlight, blocked, wire) derived from a base material. */
export type Variant = "ghost" | "selected" | "blocked" | "hover";
const variantCache = new Map<string, THREE.Material>();

export function variantOf(base: THREE.Material, variant: Variant): THREE.Material {
  const key = `${base.uuid}:${variant}`;
  let m = variantCache.get(key);
  if (m) return m;
  const src = base as THREE.MeshPhysicalMaterial;
  if (variant === "ghost") {
    m = new THREE.MeshPhysicalMaterial({
      color: src.color?.clone() ?? new THREE.Color(0x88aacc),
      metalness: 0.1,
      roughness: 0.4,
      transparent: true,
      opacity: 0.12,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
  } else {
    m = src.clone();
    const c = variant === "selected" ? 0x2f8cff : variant === "blocked" ? 0xff3b30 : 0x66ccff;
    (m as THREE.MeshStandardMaterial).emissive = new THREE.Color(c);
    (m as THREE.MeshStandardMaterial).emissiveIntensity = variant === "hover" ? 0.25 : 0.55;
  }
  m.userData.variant = variant;
  m.clippingPlanes = base.clippingPlanes;
  variantCache.set(key, m);
  return m;
}

export function applyClipping(planes: THREE.Plane[]) {
  const all = [...cache.values(), ...variantCache.values()];
  all.forEach((m) => {
    m.clippingPlanes = planes.length ? planes : null;
    m.clipShadows = true;
    m.needsUpdate = true;
  });
}

export function setWireframe(on: boolean) {
  [...cache.values(), ...variantCache.values()].forEach((m) => {
    const mm = m as THREE.MeshStandardMaterial;
    if ("wireframe" in mm) {
      mm.wireframe = on;
      mm.needsUpdate = true;
    }
  });
}

export function disposeMaterials() {
  // Free GPU programs only; keep the JS objects so meshes that survive a
  // StrictMode/Canvas remount still share the cached instances (three re-uploads on demand).
  cache.forEach((m) => m.dispose());
  variantCache.forEach((m) => m.dispose());
}
