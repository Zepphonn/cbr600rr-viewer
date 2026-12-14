"use client";
import { useEffect } from "react";
import { useViewer } from "@/store/viewer-store";

export default function PartsTray() {
  const removed = useViewer((s) => s.removed);
  const parts = useViewer((s) => s.parts);
  const flash = useViewer((s) => s.blockedFlash);
  const hovered = useViewer((s) => s.parts.find((p) => p.id === s.hoveredId));
  const st = useViewer.getState;

  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => useViewer.setState({ blockedFlash: null }), 4500);
    return () => clearTimeout(t);
  }, [flash]);

  const name = (id: string) => parts.find((p) => p.id === id)?.name ?? id;
  return (
    <footer className="border-t border-white/10 bg-[#0b1016]/95 px-3 py-2" data-testid="parts-tray">
      {flash && (
        <div className="mb-2 rounded border border-red-500/40 bg-red-500/10 px-2 py-1.5 text-[12px] text-red-200" data-testid="prereq-warning">
          Can’t remove <b>{name(flash.target)}</b> yet — first remove: {flash.blockers.map(name).join(", ")}. Blocking parts are highlighted red.
          <button className="ml-2 underline" onClick={() => st().setEnforcePrereqs(false)}>
            Switch to free-inspect
          </button>
        </div>
      )}
      <div className="flex items-center gap-2">
        <span className="shrink-0 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Parts tray ({removed.length})</span>
        <div className="flex flex-1 gap-1 overflow-x-auto py-0.5">
          {removed.length === 0 && <span className="text-[11px] text-slate-500">Select a part and press Remove to pull it into the tray.</span>}
          {removed.map((id, i) => (
            <button
              key={id}
              onClick={() => st().reinstall(id)}
              title="Click to reinstall"
              className="shrink-0 rounded border border-white/10 bg-white/5 px-2 py-0.5 text-[11px] text-slate-200 hover:border-emerald-400/40 hover:bg-emerald-500/10"
            >
              <span className="mr-1 text-slate-500">{i + 1}.</span>
              {name(id)} ↺
            </button>
          ))}
        </div>
        {removed.length > 0 && (
          <button onClick={() => st().reinstallAll()} className="shrink-0 rounded bg-white/10 px-2 py-0.5 text-[11px] text-slate-200 hover:bg-white/20">
            Reassemble all
          </button>
        )}
        <span className="w-56 shrink-0 truncate text-right text-[11px] text-slate-500">{hovered ? hovered.name : ""}</span>
      </div>
    </footer>
  );
}
