"use client";
import { useMemo, useState } from "react";
import { useViewer } from "@/store/viewer-store";
import { SUBSYSTEMS } from "@/data/cbr600rr/parts";
import type { PartDef, SubsystemId } from "@/data/cbr600rr/types";

function IconBtn({ on, title, onClick, children }: { on?: boolean; title: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      title={title}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className={`h-5 min-w-5 rounded px-1 text-[10px] leading-5 transition ${on ? "bg-sky-500/30 text-sky-200" : "text-slate-400 hover:bg-white/10 hover:text-slate-100"}`}
    >
      {children}
    </button>
  );
}

function PartRow({ part }: { part: PartDef }) {
  const selected = useViewer((s) => s.selectedId === part.id);
  const hidden = useViewer((s) => !!s.hidden[part.id]);
  const removed = useViewer((s) => s.removed.includes(part.id));
  const ghost = useViewer((s) => !!s.ghosted[part.id]);
  const isolated = useViewer((s) => s.isolated?.length === 1 && s.isolated[0] === part.id);
  const blocked = useViewer((s) => !!s.blockedFlash?.blockers.includes(part.id));
  const st = useViewer.getState;
  return (
    <div
      data-part-row={part.id}
      onClick={() => st().select(part.id)}
      onDoubleClick={() => st().focus(part.id)}
      onMouseEnter={() => st().hover(part.id)}
      onMouseLeave={() => st().hover(null)}
      className={`group flex cursor-pointer items-center gap-1 rounded py-0.5 pl-6 pr-1 text-[12px] ${selected ? "bg-sky-500/20 text-white" : blocked ? "bg-red-500/20 text-red-200" : "text-slate-300 hover:bg-white/5"}`}
    >
      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${part.verified ? "bg-emerald-400" : part.partNumber ? "bg-amber-400" : "bg-slate-600"}`} title={part.verified ? "OEM # verified" : part.partNumber ? "OEM # unverified" : "No OEM # yet"} />
      <span className={`flex-1 truncate ${removed ? "text-slate-500 line-through" : hidden ? "text-slate-500" : ""}`}>{part.name}</span>
      <span className="hidden gap-0.5 group-hover:flex">
        <IconBtn title="Isolate" on={isolated} onClick={() => st().isolate(isolated ? null : [part.id])}>
          ◎
        </IconBtn>
        <IconBtn title="Ghost (x-ray this part)" on={ghost} onClick={() => st().toggleGhost(part.id)}>
          ◌
        </IconBtn>
      </span>
      <IconBtn title={hidden ? "Show" : "Hide"} on={!hidden} onClick={() => st().toggleHidden(part.id)}>
        {hidden ? "–" : "●"}
      </IconBtn>
    </div>
  );
}

export default function AssemblyTree() {
  const parts = useViewer((s) => s.parts);
  const subsystemExplode = useViewer((s) => s.subsystemExplode);
  const isolated = useViewer((s) => s.isolated);
  const hiddenMap = useViewer((s) => s.hidden);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<Record<string, boolean>>({ engine: true });

  const tree = useMemo(() => {
    const ql = q.trim().toLowerCase();
    const match = (p: PartDef) =>
      !ql || [p.name, p.hondaName ?? "", p.partNumber ?? "", p.fiche.name, p.fiche.code ?? "", p.id].some((s) => s.toLowerCase().includes(ql));
    return SUBSYSTEMS.map((ss) => {
      const ps = parts.filter((p) => p.subsystem === ss.id && match(p));
      const asm: Record<string, PartDef[]> = {};
      ps.forEach((p) => (asm[p.assembly] ??= []).push(p));
      return { ss, count: ps.length, asm };
    }).filter((t) => t.count > 0);
  }, [parts, q]);

  const st = useViewer.getState;
  const idsOf = (id: SubsystemId) => parts.filter((p) => p.subsystem === id).map((p) => p.id);

  return (
    <aside className="flex h-full w-72 shrink-0 flex-col border-r border-white/10 bg-[#0e141b]/95">
      <div className="border-b border-white/10 p-3">
        <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Assembly tree · {parts.length} parts</div>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search name, OEM #, fiche group…"
          className="w-full rounded border border-white/10 bg-black/40 px-2 py-1.5 text-[12px] text-slate-100 outline-none placeholder:text-slate-500 focus:border-sky-500/60"
        />
        <div className="mt-2 flex gap-3 text-[10px] text-slate-500">
          <span><span className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-emerald-400" />verified #</span>
          <span><span className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-amber-400" />unverified #</span>
          <span><span className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-slate-600" />no #</span>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto p-1.5" data-testid="assembly-tree">
        {tree.map(({ ss, count, asm }) => {
          const isOpen = q ? true : !!open[ss.id];
          const ids = idsOf(ss.id);
          const isoOn = !!isolated && isolated.length === ids.length && ids.every((i) => isolated.includes(i));
          return (
            <div key={ss.id} className="mb-0.5">
              <div
                onClick={() => setOpen((o) => ({ ...o, [ss.id]: !o[ss.id] }))}
                className="group flex cursor-pointer items-center gap-1 rounded px-1 py-1 text-[12px] font-semibold text-slate-200 hover:bg-white/5"
              >
                <span className="w-3 text-slate-500">{isOpen ? "▾" : "▸"}</span>
                <span className="flex-1">{ss.label}</span>
                <span className="text-[10px] font-normal text-slate-500">{count}</span>
                <IconBtn title="Explode this subsystem" on={!!subsystemExplode[ss.id]} onClick={() => st().toggleSubsystemExplode(ss.id)}>
                  ⇱
                </IconBtn>
                <IconBtn title="Isolate subsystem" on={isoOn} onClick={() => st().isolate(isoOn ? null : ids)}>
                  ◎
                </IconBtn>
                <IconBtn
                  title="Hide / show subsystem"
                  on={!ids.every((i) => hiddenMap[i])}
                  onClick={() => st().setHiddenMany(ids, !ids.every((i) => hiddenMap[i]))}
                >
                  ●
                </IconBtn>
              </div>
              {isOpen &&
                Object.entries(asm).map(([name, ps]) => (
                  <div key={name}>
                    <div className="pl-4 pt-1 text-[10px] uppercase tracking-wider text-slate-500">{name}</div>
                    {ps.map((p) => (
                      <PartRow key={p.id} part={p} />
                    ))}
                  </div>
                ))}
            </div>
          );
        })}
      </div>
    </aside>
  );
}
