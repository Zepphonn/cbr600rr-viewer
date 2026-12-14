"use client";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { Canvas, useThree, events as createEvents } from "@react-three/fiber";
import { CameraControls, Environment, Grid, Lightformer } from "@react-three/drei";
import { EffectComposer, SMAA, Vignette } from "@react-three/postprocessing";
import BikeModel from "./BikeModel";
import GlbLayer from "./GlbLayer";
import { useViewer } from "@/store/viewer-store";
import { applyClipping, disposeMaterials } from "@/cad/materials";
import { partObjects } from "./scene-registry";

/** Millimetre camera: near 5 / far 50 000 / fov 40, default [1800, 1100, 2200]. */
export const CAMERA_DEFAULT: [number, number, number] = [1800, 1100, 2200];
export const TARGET_DEFAULT: [number, number, number] = [0, 520, 0];

function CameraRig() {
  const ref = useRef<CameraControls>(null);
  const focusRequest = useViewer((s) => s.focusRequest);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    c.setLookAt(...CAMERA_DEFAULT, ...TARGET_DEFAULT, false);
    (window as unknown as { __cam: CameraControls }).__cam = c;
  }, []);
  useEffect(() => {
    const c = ref.current;
    if (!c || !focusRequest) return;
    if (!focusRequest.id) {
      c.setLookAt(...CAMERA_DEFAULT, ...TARGET_DEFAULT, true);
      return;
    }
    const obj = partObjects.get(focusRequest.id);
    if (!obj) return;
    const box = new THREE.Box3().setFromObject(obj);
    if (box.isEmpty()) return;
    const pad = Math.max(8, box.getSize(new THREE.Vector3()).length() * 0.15);
    c.fitToBox(box, true, { paddingTop: pad, paddingBottom: pad, paddingLeft: pad, paddingRight: pad });
  }, [focusRequest]);
  return (
    <CameraControls
      ref={ref}
      makeDefault
      minDistance={15}
      maxDistance={20000}
      smoothTime={0.35}
      dollyToCursor
      infinityDolly={false}
    />
  );
}

function ClipController() {
  const clip = useViewer((s) => s.clip);
  const { gl } = useThree();
  useEffect(() => {
    gl.localClippingEnabled = true;
    if (!clip.enabled) {
      applyClipping([]);
      return;
    }
    const n = clip.axis === "x" ? new THREE.Vector3(-1, 0, 0) : clip.axis === "y" ? new THREE.Vector3(0, -1, 0) : new THREE.Vector3(0, 0, -1);
    if (clip.flip) n.negate();
    const plane = new THREE.Plane(n, clip.flip ? -clip.offset : clip.offset);
    applyClipping([plane]);
  }, [clip, gl]);
  if (!clip.enabled) return null;
  const size = 2600;
  const pos: [number, number, number] = clip.axis === "x" ? [clip.offset, 550, 0] : clip.axis === "y" ? [0, clip.offset, 0] : [0, 550, clip.offset];
  const rot: [number, number, number] = clip.axis === "x" ? [0, Math.PI / 2, 0] : clip.axis === "y" ? [-Math.PI / 2, 0, 0] : [0, 0, 0];
  return (
    <mesh position={pos} rotation={rot} raycast={() => null}>
      <planeGeometry args={[size, clip.axis === "y" ? size : 1300]} />
      <meshBasicMaterial color="#38bdf8" transparent opacity={0.06} side={THREE.DoubleSide} depthWrite={false} />
    </mesh>
  );
}

function Studio() {
  return (
    <>
      <ambientLight intensity={0.25} />
      <directionalLight
        position={[1600, 2600, 1400]}
        intensity={2.2}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-1400}
        shadow-camera-right={1400}
        shadow-camera-top={1400}
        shadow-camera-bottom={-1400}
        shadow-camera-near={100}
        shadow-camera-far={8000}
        shadow-bias={-0.0004}
      />
      <directionalLight position={[-2000, 900, -1600]} intensity={0.7} />
      <Environment resolution={256} frames={1}>
        <Lightformer form="rect" intensity={3} color="#ffffff" position={[0, 3000, 0]} rotation-x={Math.PI / 2} scale={[4000, 1500, 1]} />
        <Lightformer form="rect" intensity={1.6} color="#dbeafe" position={[3000, 1200, 0]} rotation-y={-Math.PI / 2} scale={[3000, 800, 1]} />
        <Lightformer form="rect" intensity={1.2} color="#fde7c7" position={[-3000, 900, 1500]} rotation-y={Math.PI / 2} scale={[3000, 600, 1]} />
        <Lightformer form="ring" intensity={2} color="#ffffff" position={[0, 1500, 3000]} scale={900} />
      </Environment>
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.5, 0]} receiveShadow raycast={() => null}>
        <planeGeometry args={[12000, 12000]} />
        <shadowMaterial opacity={0.28} />
      </mesh>
      <Grid
        position={[0, 0, 0]}
        args={[6000, 6000]}
        cellSize={10}
        cellThickness={0.5}
        cellColor="#2a3340"
        sectionSize={100}
        sectionThickness={1}
        sectionColor="#3b4a5e"
        fadeDistance={9000}
        fadeStrength={1.4}
        infiniteGrid
      />
    </>
  );
}

const shown = (o: THREE.Object3D | null) => {
  for (; o; o = o.parent) if (!o.visible) return false;
  return true;
};
/** Ignore hidden/removed parts and geometry cut away by the section plane. */
function clipKeeps(p: THREE.Vector3) {
  const c = useViewer.getState().clip;
  if (!c.enabled) return true;
  const v = c.axis === "x" ? p.x : c.axis === "y" ? p.y : p.z;
  return c.flip ? v >= c.offset : v <= c.offset;
}

export default function Scene() {
  useEffect(() => () => disposeMaterials(), []);
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ fov: 40, near: 5, far: 50000, position: CAMERA_DEFAULT }}
      gl={{ antialias: false, logarithmicDepthBuffer: true, preserveDrawingBuffer: true }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.05;
        gl.localClippingEnabled = true;
      }}
      events={(s) => ({ ...createEvents(s), filter: (hits) => hits.filter((h) => shown(h.object) && clipKeeps(h.point)) })}
      onPointerMissed={() => useViewer.getState().select(null)}
    >
      <color attach="background" args={["#0b0f14"]} />
      <CameraRig />
      <Studio />
      <BikeModel />
      <GlbLayer />
      <ClipController />
      <EffectComposer multisampling={0}>
        <SMAA />
        <Vignette eskil={false} offset={0.2} darkness={0.55} />
      </EffectComposer>
    </Canvas>
  );
}
