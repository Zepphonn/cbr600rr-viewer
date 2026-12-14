"use client";
import { useMemo, useState } from "react";
import { useViewer } from "@/store/viewer-store";
import { ENGINE_AREAS, ENGINE_GROUPS, engineGroupsForPart, groupUrl, type EngineGroup } from "@/data/cbr600rr/fiche/engine-2010-aus";

/**
 * Engine diagram panel: a schematic of the whole PC40 engine with one clickable
 * zone per fiche group, plus the group's CMSNL exploded diagram and parts list.
 * Clicking a zone or "Show in 3D" isolates the matching CAD parts in the viewport.
 */

type Zone = { code: string; x: number; y: number; w: number; h: number; round?: boolean };

// Schematic only, not to scale. Centre: the engine seen from the side, front to the left.
// Left and right columns: parts that sit on each end of the crankshaft.
const ZONES: Zone[] = [
  { code: "E__1900", x: 190, y: 8, w: 170, h: 24 },
  { code: "E__1800", x: 190, y: 36, w: 170, h: 26 },
  { code: "E__0100", x: 160, y: 68, w: 200, h: 24 },
  { code: "E__0300", x: 160, y: 96, w: 130, h: 28 },
  { code: "E__0400", x: 294, y: 96, w: 66, h: 64 },
  { code: "E__0200", x: 160, y: 128, w: 130, h: 32 },
  { code: "E__1700", x: 120, y: 100, w: 36, h: 36, round: true },
  { code: "E__1100", x: 364, y: 120, w: 56, h: 40 },
  { code: "E__1300", x: 130, y: 164, w: 290, h: 92 },
  { code: "E__1400", x: 144, y: 176, w: 126, h: 44 },
  { code: "E__1500", x: 280, y: 176, w: 126, h: 44 },
  { code: "E__1600", x: 280, y: 224, w: 126, h: 24 },
  { code: "E__1200", x: 170, y: 262, w: 210, h: 30 },
  { code: "E__0800", x: 14, y: 70, w: 70, h: 70, round: true },
  { code: "E__0900", x: 24, y: 150, w: 50, h: 50, round: true },
  { code: "E__0700", x: 24, y: 210, w: 50, h: 50, round: true },
  { code: "E__0501", x: 466, y: 70, w: 70, h: 70, round: true },
  { code: "E__0600", x: 476, y: 150, w: 50, h: 50, round: true },
  { code: "E__1000", x: 476, y: 210, w: 50, h: 50, round: true },
];

const byCode = new Map(ENGINE_GROUPS.map((g) => [g.code, g]));

function Schematic({ active, onPick }: { active: string | null; onPick: (g: EngineGroup) => void }) {
  return (
    <svg viewBox="0 0 550 300" className="w-full select-none" role="img" aria-label="Engine schematic">
      <text x={49} y={60} textAnchor="middle" className="fill-slate-500 text-[9px]">LEFT END</text>
      <text x={501} y={60} textAnchor="middle" className="fill-slate-500 text-[9px]">RIGHT END</text>
      <text x={130} y={298} className="fill-slate-600 text-[8px]">← front · schematic, not to scale</text>
      {ZONES.map((z) => {
        const g = byCode.get(z.code)!;
        const on = active === z.code;
        const cls = on ? "fill-sky-500/40 stroke-sky-300" : z.code === "E__1300" ? "fill-white/[0.03] stroke-white/25 hover:fill-white/10" : "fill-white/[0.06] stroke-white/30 hover:fill-sky-500/20";
        const cx = z.x + z.w / 2;
        const labelY = z.code === "E__1300" ? z.y + z.h - 4 : z.y + z.h / 2 + 3;
        return (
          <g key={z.code} className="cursor-pointer" onClick={() => onPick(g)} data-group={z.code}>
            <title>{`${g.label} ${g.name}`}</title>
            {z.round ? (
              <circle cx={cx} cy={z.y + z.h / 2} r={z.w / 2} className={cls} strokeWidth={1} />
            ) : (
              <rect x={z.x} y={z.y} width={z.w} height={z.h} rx={4} className={cls} strokeWidth={1} />
            )}
            <text x={cx} y={labelY} textAnchor="middle" className={`pointer-events-none text-[8.5px] ${on ? "fill-white" : "fill-slate-300"}`}>
              {z.round || z.w < 90 ? g.label : `${g.label} ${g.name}`}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export default function EngineDiagram() {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState<string | null>("E__1400");
  const [query, setQuery] = useState("");
  const [imgFailed, setImgFailed] = useState<Record<string, boolean>>({});
  const parts = useViewer((s) => s.parts);
  const selectedId = useViewer((s) => s.selectedId);
  const isolated = useViewer((s) => s.isolated);
  const st = useViewer.getState;

  const pnToPart = useMemo(() => {
    const m = new Map<string, string>();
    parts.forEach((p) => p.partNumber && m.set(p.partNumber, p.id));
    return m;
  }, [parts]);

  // Clicking a part in 3D jumps the panel to its group (state adjusted during render, no effect).
  const [syncedSel, setSyncedSel] = useState<string | null>(null);
  if (open && selectedId !== syncedSel) {
    setSyncedSel(selectedId);
    const gs = selectedId ? engineGroupsForPart(selectedId) : [];
    if (gs.length && !gs.some((g) => g.code === code)) setCode(gs[0].code);
  }

  const group = code ? byCode.get(code) ?? null : null;
  const q = query.trim().toLowerCase();
  const hits = useMemo(
    () => (q.length < 2 ? [] : ENGINE_GROUPS.flatMap((g) => g.rows.filter(([, pn, d]) => pn.toLowerCase().includes(q) || d.toLowerCase().includes(q)).map((row) => ({ g, row })))).slice(0, 200),
    [q],
  );

  const show3d = (g: EngineGroup) => {
    const ids = g.partIds.filter((id) => parts.some((p) => p.id === id));
    st().isolate(ids);
    st().select(ids[0] ?? null);
    if (ids[0]) st().focus(ids[0]);
  };
  const pick = (g: EngineGroup) => {
    setCode(g.code);
    setQuery("");
    show3d(g);
  };

  if (!open)
    return (
      <button
        data-testid="engine-diagram-open"
        onClick={() => setOpen(true)}
        className="absolute right-2 top-2 z-10 rounded border border-white/15 bg-[#0f151c]/90 px-2.5 py-1 text-[12px] text-slate-200 shadow hover:bg-sky-500/20"
      >
        Engine diagram
      </button>
    );

  return (
    <aside data-testid="engine-diagram" className="absolute inset-y-0 right-0 z-20 flex w-[min(520px,100%)] flex-col border-l border-white/10 bg-[#0f151c]/95 text-slate-200 shadow-2xl backdrop-blur">
      <div className="flex items-center gap-2 border-b border-white/10 px-3 py-2">
        <h3 className="text-[14px] font-semibold">Engine diagram</h3>
        <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-200" title="Numbers come from the 2010 Australian-type parts lists on CMSNL. They are the same PC40 engine generation but are not confirmed for the 2012 bike.">
          2010 AUS fiche · unconfirmed for 2012
        </span>
        {isolated && (
          <button className="ml-auto rounded px-2 py-0.5 text-[11px] text-slate-300 hover:bg-white/10" onClick={() => st().isolate(null)}>
            Show whole bike
          </button>
        )}
        <button className={`${isolated ? "" : "ml-auto "}text-slate-400 hover:text-white`} onClick={() => setOpen(false)} aria-label="Close">
          ✕
        </button>
      </div>

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 py-3 text-[12px]">
        <Schematic active={code} onPick={pick} />

        <div className="space-y-1">
          {ENGINE_AREAS.map((a) => (
            <div key={a} className="flex flex-wrap items-center gap-1">
              <span className="w-32 shrink-0 text-[10px] uppercase tracking-wide text-slate-500">{a}</span>
              {ENGINE_GROUPS.filter((g) => g.area === a).map((g) => (
                <button key={g.code} onClick={() => pick(g)} className={`rounded px-1.5 py-0.5 text-[11px] ${g.code === code ? "bg-sky-500/30 text-white" : "bg-white/5 text-slate-300 hover:bg-white/10"}`}>
                  {g.label} {g.name}
                </button>
              ))}
            </div>
          ))}
        </div>

        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search all engine parts: number or name (e.g. 14401, shim, gasket)"
          className="w-full rounded border border-white/10 bg-black/30 px-2 py-1.5 text-[12px] outline-none focus:border-sky-400/60"
        />

        {q.length >= 2 ? (
          <table className="w-full text-left">
            <tbody>
              {hits.map(({ g, row: [ref, pn, d] }, i) => (
                <tr key={`${g.code}-${pn}-${i}`} className="cursor-pointer border-t border-white/5 hover:bg-white/5" onClick={() => pick(g)}>
                  <td className="py-1 pr-2 text-slate-500">{g.label}</td>
                  <td className="pr-2 text-slate-500">{ref}</td>
                  <td className="pr-2 font-mono">{pn}</td>
                  <td>{d}</td>
                </tr>
              ))}
              {!hits.length && (
                <tr>
                  <td className="py-2 text-slate-500">No matches.</td>
                </tr>
              )}
            </tbody>
          </table>
        ) : (
          group && (
            <section className="space-y-2">
              <div className="flex items-center gap-2">
                <h4 className="text-[13px] font-semibold">
                  {group.label} {group.name}
                </h4>
                <span className="text-slate-500">{group.rows.length} rows</span>
                <button className="ml-auto rounded bg-sky-500/20 px-2 py-0.5 text-[11px] text-sky-100 hover:bg-sky-500/30" onClick={() => show3d(group)}>
                  Show in 3D
                </button>
                <a className="rounded px-2 py-0.5 text-[11px] text-slate-300 hover:bg-white/10" href={groupUrl(group)} target="_blank" rel="noreferrer">
                  CMSNL page ↗
                </a>
              </div>
              <div className="text-[11px] text-slate-400">
                3D parts: {group.partIds.map((id) => parts.find((p) => p.id === id)?.name ?? id).join(", ")}
              </div>
              {imgFailed[group.code] ? (
                <a href={group.img} target="_blank" rel="noreferrer" className="block rounded border border-white/10 p-3 text-center text-slate-400 hover:bg-white/5">
                  Diagram didn&apos;t load here. Open it on CMSNL ↗
                </a>
              ) : (
                <a href={group.img} target="_blank" rel="noreferrer" title="Open the full-size diagram">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={group.img}
                    alt={`${group.name} exploded diagram (CMSNL)`}
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    onError={() => setImgFailed((m) => ({ ...m, [group.code]: true }))}
                    className="w-full rounded bg-white"
                  />
                </a>
              )}
              <table className="w-full text-left">
                <thead className="text-[10px] uppercase text-slate-500">
                  <tr>
                    <th className="w-10 py-1">Ref</th>
                    <th className="w-32">Part no.</th>
                    <th>Description</th>
                  </tr>
                </thead>
                <tbody>
                  {group.rows.map(([ref, pn, d], i) => {
                    const linked = pnToPart.get(pn);
                    return (
                      <tr key={`${pn}-${i}`} className="border-t border-white/5">
                        <td className="py-1 text-slate-500">{ref}</td>
                        <td className="font-mono">{pn}</td>
                        <td>
                          {d}
                          {linked && (
                            <button
                              className="ml-2 rounded bg-emerald-500/15 px-1 text-[10px] text-emerald-200 hover:bg-emerald-500/30"
                              onClick={() => {
                                st().select(linked);
                                st().focus(linked);
                              }}
                            >
                              in 3D
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <p className="text-[10px] text-slate-500">
                Diagram and numbers: CMSNL, CBR600RR 2010 Australian type (model 32501), read 2026-12-14. Descriptions paraphrased. Check numbers against a 2012 fiche before ordering.
              </p>
            </section>
          )
        )}
      </div>
    </aside>
  );
}
