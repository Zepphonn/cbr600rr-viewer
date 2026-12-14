"use client";
import { useEffect } from "react";
import Scene from "./Scene";
import AssemblyTree from "./AssemblyTree";
import Inspector from "./Inspector";
import Toolbar from "./Toolbar";
import PartsTray from "./PartsTray";
import ImportModal from "./ImportModal";
import { useViewer } from "@/store/viewer-store";
import { partObjects } from "./scene-registry";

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

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#0b0f14] text-slate-200">
      <Toolbar />
      <div className="flex min-h-0 flex-1">
        <AssemblyTree />
        <main className="relative min-w-0 flex-1" data-testid="viewport">
          <Scene />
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
