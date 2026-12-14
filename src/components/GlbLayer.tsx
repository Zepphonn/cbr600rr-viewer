"use client";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { useViewer } from "@/store/viewer-store";
import { loadGlb, splitByPart } from "@/lib/glb-mapper";
import { preparedModel } from "@/lib/model-prep";
import { disposeObject } from "@/cad/util";

/**
 * Renders an imported .glb split per part id so it explodes / selects / hides
 * exactly like the procedural geometry.
 */
export default function GlbLayer() {
  const glb = useViewer((s) => s.glb);
  const [groups, setGroups] = useState<Record<string, THREE.Group> | null>(null);

  useEffect(() => {
    if (!glb) return;
    let alive = true;
    let loaded: Record<string, THREE.Group> | null = null;
    // A model prepared by model-prep (fitted + cut per part) is cached; it shares
    // geometry with the cache, so it is cloned here and not disposed on unmount.
    const cached = preparedModel(glb.url);
    const source = cached ? Promise.resolve(cached.clone(true)) : loadGlb(glb.url);
    source
      .then((scene) => {
        if (!alive) return;
        loaded = splitByPart(scene, glb.map, glb.scale, glb.matrix);
        setGroups(loaded);
      })
      .catch((e) => console.error("[glb] load failed", e));
    return () => {
      alive = false;
      if (loaded && !cached) Object.values(loaded).forEach(disposeObject);
      setGroups(null);
    };
  }, [glb]);

  if (!glb || !groups) return null;
  return (
    <group name="glb-import">
      {Object.entries(groups).map(([partId, g]) => (
        <GlbPart key={partId} partId={partId} object={g} />
      ))}
    </group>
  );
}

function GlbPart({ partId, object }: { partId: string; object: THREE.Group }) {
  const ref = useRef<THREE.Group>(null);
  const part = useViewer((s) => s.parts.find((p) => p.id === partId));
  const visible = useViewer((s) => !s.hidden[partId] && !s.removed.includes(partId) && (!s.isolated || s.isolated.includes(partId)));
  const cur = useRef(0);
  useFrame((_, dt) => {
    if (!ref.current || !part) return;
    const s = useViewer.getState();
    cur.current = THREE.MathUtils.damp(cur.current, Math.max(s.explode, s.subsystemExplode[part.subsystem] ?? 0), 6, dt);
    const d = new THREE.Vector3(...part.explode.vector).normalize().multiplyScalar(part.explode.distance * cur.current);
    ref.current.position.copy(d);
  });
  return (
    <group ref={ref} visible={visible}>
      <primitive
        object={object}
        onClick={(e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation();
          useViewer.getState().select(partId);
        }}
      />
    </group>
  );
}
