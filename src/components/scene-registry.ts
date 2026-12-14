/**
 * Module-level registry of live part Object3Ds (for camera focus & bbox queries).
 * Kept outside Zustand so the store holds only serialisable data.
 */
import type * as THREE from "three";

export const partObjects = new Map<string, THREE.Object3D>();
