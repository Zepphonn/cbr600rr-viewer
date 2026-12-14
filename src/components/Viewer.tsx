"use client";
import { useEffect } from "react";
import Scene from "./Scene";
import AssemblyTree from "./AssemblyTree";
import Inspector from "./Inspector";
import Toolbar from "./Toolbar";
import PartsTray from "./PartsTray";
import ImportModal from "./ImportModal";
import EngineDiagram from "./EngineDiagram";
import { useViewer } from "@/store/viewer-store";
import { partObjects } from "./scene-registry";
import { prepareModel, readManifest } from "@/lib/model-prep";

export default function Viewer() {
  useEffect(() => {
    // Exposed for automated checks & console debugging.
    Object.assign(window, { __cbr: useViewer, __parts: partObjects });
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === "INPUT" || (e.target as HTMLElement)?.tagName === "TEXTAREA") return;
      const s = useViewer.getState();
      if (e.key === "f" && s.selectedId) s.focus(s.selectedId);
      if (e.key === "Escape") {
        s.select(null);
        s.isolate(null);
      }
      if ((e.key === "Delete" || e.key === "Backspace") && s.selectedId) s.disassemble(s.selectedId);
      if (e.key === "x") s.setGlobalGhost(!s.globalGhost);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    let alive = true;
    // The model named in public/models/models.json loads at start-up (see public/models/README.md).
    readManifest()
      .then(async (m) => {
        if (!m || !alive) return;
        const s = useViewer.getState();
        const b = await prepareModel(m.url, s.parts, m.mapping, m.fit);
        if (!alive) return;
        s.setGlb({ url: m.url, fileName: m.url.split("/").pop() ?? m.url, map: b.map, hideProcedural: true, scale: b.scale, matrix: b.matrix, hideIds: b.hideIds, report: b.report });
        console.info("[model]", b.report);
      })
      .catch((e) => console.warn("[model] not loaded:", (e as Error).message));
    return () => {
      alive = false;
    };
  }, []);

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#0b0f14] text-slate-200">
      <Toolbar />
      <div className="flex min-h-0 flex-1">
        <AssemblyTree />
        <main className="relative min-w-0 flex-1" data-testid="viewport">
          <Scene />
          <EngineDiagram />
          <div className="pointer-events-none absolute bottom-2 left-2 text-[10px] text-slate-500">
            Click select · Double-click / F focus · Del remove · X x-ray · Esc clear
          </div>
        </main>
        <Inspector />
      </div>
      <PartsTray />
      <ImportModal />
    </div>
  );
}
