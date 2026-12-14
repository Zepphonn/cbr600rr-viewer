"use client";
import { useViewer, type ClipAxis } from "@/store/viewer-store";

function Toggle({ on, onClick, children, title }: { on: boolean; onClick: () => void; children: React.ReactNode; title?: string }) {
  return (
    <button
      title={title}
      onClick={onClick}
      className={`rounded border px-2 py-1 text-[11px] font-medium transition ${on ? "border-sky-400/60 bg-sky-500/20 text-sky-100" : "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"}`}
    >
      {children}
    </button>
  );
}

const RANGE: Record<ClipAxis, [number, number]> = { x: [-1050, 1050], y: [0, 1150], z: [-360, 360] };

export default function Toolbar() {
  const explode = useViewer((s) => s.explode);
  const ghost = useViewer((s) => s.globalGhost);
  const wire = useViewer((s) => s.wireframe);
  const clip = useViewer((s) => s.clip);
  const enforce = useViewer((s) => s.enforcePrereqs);
  const isolated = useViewer((s) => s.isolated);
  const st = useViewer.getState;
  const [lo, hi] = RANGE[clip.axis];
  return (
    <header className="flex flex-wrap items-center gap-3 border-b border-white/10 bg-[#0b1016]/95 px-3 py-2">
      <div className="mr-2">
        <div className="text-[13px] font-semibold text-white">CBR600RR · PC40 · 2012</div>
        <div className="text-[10px] text-slate-500">1 unit = 1 mm · procedural CAD</div>
      </div>
      <label className="flex items-center gap-2 text-[11px] text-slate-300">
        Explode
        <input
          data-testid="explode-slider"
          type="range"
          min={0}
          max={100}
          value={Math.round(explode * 100)}
          onChange={(e) => st().setExplode(Number(e.target.value) / 100)}
          className="w-36 accent-sky-400"
        />
        <span className="w-8 font-mono text-slate-400">{Math.round(explode * 100)}%</span>
      </label>
      <div className="h-6 w-px bg-white/10" />
      <Toggle on={ghost} onClick={() => st().setGlobalGhost(!ghost)} title="Global X-ray / ghost">
        X-ray
      </Toggle>
      <Toggle on={wire} onClick={() => st().setWireframe(!wire)} title="CAD edge overlay">
        Wireframe
      </Toggle>
      <div className="flex items-center gap-1">
        <Toggle on={clip.enabled} onClick={() => st().setClip({ enabled: !clip.enabled })} title="Cross-section clipping plane">
          Section
        </Toggle>
        {(["x", "y", "z"] as ClipAxis[]).map((a) => (
          <Toggle key={a} on={clip.enabled && clip.axis === a} onClick={() => st().setClip({ enabled: true, axis: a, offset: a === "y" ? 500 : 0 })}>
            {a.toUpperCase()}
          </Toggle>
        ))}
        {clip.enabled && (
          <>
            <input
              type="range"
              min={lo}
              max={hi}
              value={clip.offset}
              onChange={(e) => st().setClip({ offset: Number(e.target.value) })}
              className="w-28 accent-sky-400"
            />
            <span className="w-14 font-mono text-[11px] text-slate-400">{clip.offset} mm</span>
            <Toggle on={clip.flip} onClick={() => st().setClip({ flip: !clip.flip })}>
              Flip
            </Toggle>
          </>
        )}
      </div>
      <div className="h-6 w-px bg-white/10" />
      <Toggle on={enforce} onClick={() => st().setEnforcePrereqs(!enforce)} title="Teardown prerequisite check (off = free-inspect)">
        {enforce ? "Prereq check" : "Free inspect"}
      </Toggle>
      {isolated && (
        <Toggle on onClick={() => st().isolate(null)}>
          Exit isolate
        </Toggle>
      )}
      <div className="ml-auto flex gap-1">
        <Toggle on={false} onClick={() => st().focus(null)}>
          Reset view
        </Toggle>
        <Toggle on={false} onClick={() => st().setImportOpen(true)}>
          Import…
        </Toggle>
      </div>
    </header>
  );
}
