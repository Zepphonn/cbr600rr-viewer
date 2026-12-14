"use client";
/**
 * Zustand store: selection, visibility, explode, teardown, inspection modes and
 * imported overrides. No three.js objects live here — only ids & plain data.
 */
import { create } from "zustand";
import type { PartDef, SubsystemId } from "@/data/cbr600rr/types";
import { PARTS } from "@/data/cbr600rr/parts";
import { blockingParts } from "@/data/cbr600rr/teardown";

export type ClipAxis = "x" | "y" | "z";
export interface ClipState {
  enabled: boolean;
  axis: ClipAxis;
  /** Plane offset in mm (bike space). */
  offset: number;
  flip: boolean;
}

export interface GlbBinding {
  /** node name in the glTF → part id */
  map: Record<string, string>;
  url: string;
  fileName: string;
  hideProcedural: boolean;
  /** mm per model unit (1000 for metre exports). */
  scale: number;
  /** Full model → bike-space transform (column-major), from glb-fit. Overrides `scale`. */
  matrix?: number[];
  /** CAD parts the model replaces (hidden). When absent, every mapped part is hidden. */
  hideIds?: string[];
  /** How the binding was made, shown in the import panel. */
  report?: string;
}

interface ViewerState {
  parts: PartDef[];
  selectedId: string | null;
  hoveredId: string | null;
  hidden: Record<string, boolean>;
  isolated: string[] | null;
  ghosted: Record<string, boolean>;
  globalGhost: boolean;
  wireframe: boolean;
  clip: ClipState;
  explode: number; // 0..1
  subsystemExplode: Partial<Record<SubsystemId, number>>;
  removed: string[]; // ordered tray
  enforcePrereqs: boolean;
  blockedFlash: { target: string; blockers: string[]; at: number } | null;
  focusRequest: { id: string | null; at: number } | null;
  glb: GlbBinding | null;
  importOpen: boolean;

  select: (id: string | null) => void;
  hover: (id: string | null) => void;
  toggleHidden: (id: string) => void;
  setHiddenMany: (ids: string[], hidden: boolean) => void;
  isolate: (ids: string[] | null) => void;
  toggleGhost: (id: string) => void;
  setGlobalGhost: (v: boolean) => void;
  setWireframe: (v: boolean) => void;
  setClip: (c: Partial<ClipState>) => void;
  setExplode: (v: number) => void;
  toggleSubsystemExplode: (id: SubsystemId) => void;
  disassemble: (id: string) => { ok: boolean; blockers: string[] };
  reinstall: (id: string) => void;
  reinstallAll: () => void;
  setEnforcePrereqs: (v: boolean) => void;
  focus: (id: string | null) => void;
  mergeParts: (updates: Partial<PartDef>[]) => { updated: number; added: number };
  setGlb: (g: GlbBinding | null) => void;
  setImportOpen: (v: boolean) => void;
}

export const useViewer = create<ViewerState>((set, get) => ({
  parts: PARTS,
  selectedId: null,
  hoveredId: null,
  hidden: {},
  isolated: null,
  ghosted: {},
  globalGhost: false,
  wireframe: false,
  clip: { enabled: false, axis: "z", offset: 0, flip: false },
  explode: 0,
  subsystemExplode: {},
  removed: [],
  enforcePrereqs: true,
  blockedFlash: null,
  focusRequest: null,
  glb: null,
  importOpen: false,

  select: (id) => set({ selectedId: id }),
  hover: (id) => (get().hoveredId === id ? undefined : set({ hoveredId: id })),
  toggleHidden: (id) => set((s) => ({ hidden: { ...s.hidden, [id]: !s.hidden[id] } })),
  setHiddenMany: (ids, hidden) =>
    set((s) => {
      const h = { ...s.hidden };
      ids.forEach((i) => (h[i] = hidden));
      return { hidden: h };
    }),
  isolate: (ids) => set({ isolated: ids && ids.length ? ids : null }),
  toggleGhost: (id) => set((s) => ({ ghosted: { ...s.ghosted, [id]: !s.ghosted[id] } })),
  setGlobalGhost: (v) => set({ globalGhost: v }),
  setWireframe: (v) => set({ wireframe: v }),
  setClip: (c) => set((s) => ({ clip: { ...s.clip, ...c } })),
  setExplode: (v) => set({ explode: Math.min(1, Math.max(0, v)) }),
  toggleSubsystemExplode: (id) =>
    set((s) => ({ subsystemExplode: { ...s.subsystemExplode, [id]: s.subsystemExplode[id] ? 0 : 1 } })),
  disassemble: (id) => {
    const s = get();
    if (s.removed.includes(id)) return { ok: true, blockers: [] };
    const blockers = blockingParts(id, s.removed);
    if (s.enforcePrereqs && blockers.length) {
      set({ blockedFlash: { target: id, blockers, at: Date.now() } });
      return { ok: false, blockers };
    }
    set({ removed: [...s.removed, id], blockedFlash: null, selectedId: s.selectedId === id ? null : s.selectedId });
    return { ok: true, blockers };
  },
  reinstall: (id) =>
    set((s) => {
      // Can't refit a part while something that required it off is still out (unless free-inspect).
      const dependants = s.removed.filter((r) => r !== id && s.parts.find((p) => p.id === r)?.prerequisites.includes(id));
      if (s.enforcePrereqs && dependants.length) return { blockedFlash: { target: id, blockers: dependants, at: Date.now() } };
      return { removed: s.removed.filter((r) => r !== id) };
    }),
  reinstallAll: () => set({ removed: [], blockedFlash: null }),
  setEnforcePrereqs: (v) => set({ enforcePrereqs: v, blockedFlash: null }),
  focus: (id) => set({ focusRequest: { id, at: Date.now() } }),
  mergeParts: (updates) => {
    let updated = 0;
    let added = 0;
    const parts = [...get().parts];
    updates.forEach((u) => {
      if (!u.id) return;
      const i = parts.findIndex((p) => p.id === u.id);
      if (i >= 0) {
        const torque = u.torque
          ? [...parts[i].torque.filter((x) => !u.torque!.some((t) => t.item === x.item)), ...u.torque]
          : parts[i].torque;
        parts[i] = { ...parts[i], ...u, torque, fiche: { ...parts[i].fiche, ...(u.fiche ?? {}) } } as PartDef;
        updated++;
      } else if (u.name && u.subsystem) {
        parts.push({
          hondaName: null,
          assembly: "Imported",
          fiche: { name: "IMPORTED", code: null, codeVerified: false, ref: null },
          partNumber: null,
          verified: false,
          quantity: 1,
          material: "—",
          torque: [],
          prerequisites: [],
          explode: { vector: [0, 1, 0], distance: 200 },
          builder: "",
          ...u,
        } as PartDef);
        added++;
      }
    });
    set({ parts });
    return { updated, added };
  },
  setGlb: (g) => set({ glb: g }),
  setImportOpen: (v) => set({ importOpen: v }),
}));
