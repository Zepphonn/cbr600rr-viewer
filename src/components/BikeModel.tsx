"use client";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { buildPart } from "@/cad/registry";
import { disposeObject } from "@/cad/util";
import { variantOf, type Variant } from "@/cad/materials";
import { useViewer } from "@/store/viewer-store";
import { SUBSYSTEMS } from "@/data/cbr600rr/parts";
import type { PartDef } from "@/data/cbr600rr/types";
import { partObjects } from "./scene-registry";

const EDGE_ANGLE = 28;
const edgeMat = new THREE.LineBasicMaterial({ color: 0x7fd4ff, transparent: true, opacity: 0.55 });

function setVariant(root: THREE.Object3D, variant: Variant | null) {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    if (!m.userData.baseMat) m.userData.baseMat = m.material;
    const base = m.userData.baseMat as THREE.Material;
    m.material = variant ? variantOf(base, variant) : base;
    m.castShadow = variant !== "ghost";
  });
}

function setEdges(root: THREE.Object3D, on: boolean) {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || (m as unknown as THREE.InstancedMesh).isInstancedMesh) return;
    let edges = m.userData.edges as THREE.LineSegments | undefined;
    if (on && !edges) {
      edges = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, EDGE_ANGLE), edgeMat);
      edges.raycast = () => {};
      m.userData.edges = edges;
      m.add(edges);
    }
    if (edges) edges.visible = on;
  });
}

function PartNode({ part }: { part: PartDef }) {
  const outer = useRef<THREE.Group>(null);
  const built = useMemo(() => {
    const obj = buildPart(part.builder);
    if (!obj) return null;
    const box = new THREE.Box3().setFromObject(obj);
    const centre = box.getCenter(new THREE.Vector3());
    obj.position.sub(centre);
    obj.traverse((o) => (o.userData.partId = part.id));
    return { obj, centre };
  }, [part.builder, part.id]);

  useEffect(() => () => built?.obj && disposeObject(built.obj), [built]);

  const selected = useViewer((s) => s.selectedId === part.id);
  const hovered = useViewer((s) => s.hoveredId === part.id);
  const ghost = useViewer((s) => s.globalGhost || !!s.ghosted[part.id]);
  const blocked = useViewer((s) => !!s.blockedFlash?.blockers.includes(part.id));
  const wire = useViewer((s) => s.wireframe);
  const visible = useViewer((s) => {
    if (s.hidden[part.id] || s.removed.includes(part.id)) return false;
    if (s.isolated && !s.isolated.includes(part.id)) return false;
    if (s.glb?.hideProcedural && (s.glb.hideIds ?? Object.values(s.glb.map)).includes(part.id)) return false;
    return true;
  });

  useEffect(() => {
    if (!built) return;
    const variant: Variant | null = blocked ? "blocked" : selected ? "selected" : ghost ? "ghost" : hovered ? "hover" : null;
    setVariant(built.obj, variant);
  }, [built, selected, hovered, ghost, blocked]);

  useEffect(() => {
    if (built) setEdges(built.obj, wire);
  }, [built, wire]);

  useEffect(() => {
    if (!outer.current) return;
    partObjects.set(part.id, outer.current);
    return () => {
      partObjects.delete(part.id);
    };
  }, [part.id, built]);

  const dir = useMemo(() => new THREE.Vector3(...part.explode.vector).normalize(), [part.explode.vector]);
  const current = useRef(0);
  useFrame((_, dt) => {
    const g = outer.current;
    if (!g || !built) return;
    const s = useViewer.getState();
    const target = Math.max(s.explode, s.subsystemExplode[part.subsystem] ?? 0);
    current.current = THREE.MathUtils.damp(current.current, target, 6, dt);
    const e = current.current;
    g.position.copy(built.centre).addScaledVector(dir, part.explode.distance * e);
    const r = part.explode.rotation;
    if (r) g.rotation.set(r[0] * e, r[1] * e, r[2] * e);
  });

  if (!built) return null;

  const onClick = (ev: ThreeEvent<MouseEvent>) => {
    ev.stopPropagation();
    useViewer.getState().select(part.id);
  };
  return (
    <group ref={outer} visible={visible} name={part.id} position={built.centre}>
      <primitive
        object={built.obj}
        onClick={onClick}
        onDoubleClick={(ev: ThreeEvent<MouseEvent>) => {
          ev.stopPropagation();
          useViewer.getState().focus(part.id);
        }}
        onPointerOver={(ev: ThreeEvent<PointerEvent>) => {
          ev.stopPropagation();
          useViewer.getState().hover(part.id);
        }}
        onPointerOut={() => useViewer.getState().hoveredId === part.id && useViewer.getState().hover(null)}
      />
    </group>
  );
}

export default function BikeModel() {
  const parts = useViewer((s) => s.parts);
  const buildable = parts.filter((p) => p.builder);
  return (
    <group name="cbr600rr" onPointerMissed={() => useViewer.getState().select(null)}>
      {SUBSYSTEMS.map((ss) => (
        <group key={ss.id} name={ss.id}>
          {buildable
            .filter((p) => p.subsystem === ss.id)
            .map((p) => (
              <PartNode key={p.id} part={p} />
            ))}
        </group>
      ))}
    </group>
  );
}
