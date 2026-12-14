"use client";
import { useViewer } from "@/store/viewer-store";
import { SOURCES } from "@/data/cbr600rr/sources";
import { SPEC_SHEET } from "@/data/cbr600rr/specs";
import { blockingParts, removalSequence } from "@/data/cbr600rr/teardown";

function Badge({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return (
    <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${ok ? "bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/40" : "bg-amber-500/10 text-amber-300 ring-1 ring-amber-500/30"}`}>
      {children}
    </span>
  );
}

function SourceLink({ id }: { id?: string }) {
  if (!id) return null;
  const s = SOURCES[id];
  if (!s) return id.startsWith("http") ? <a className="text-sky-400 hover:underline" href={id} target="_blank" rel="noreferrer">source</a> : <span>{id}</span>;
  return s.url ? (
    <a className="text-sky-400 hover:underline" href={s.url} target="_blank" rel="noreferrer" title={s.title}>
      {s.id}
    </a>
  ) : (
    <span title={s.title}>{s.id}</span>
  );
}

function Row({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[110px_1fr] gap-2 border-b border-white/5 py-1.5 text-[12px]">
      <div className="text-slate-500">{k}</div>
      <div className="text-slate-200">{children}</div>
    </div>
  );
}

function SpecSheet() {
  return (
    <div className="p-3">
      <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">2012 CBR600RR (PC40) · spec sheet</div>
      <p className="mb-3 text-[11px] text-slate-500">Select a part in the tree or the 3D view. Double-click to focus.</p>
      {SPEC_SHEET.map((g) => (
        <div key={g.group} className="mb-3">
          <div className="mb-1 text-[10px] uppercase tracking-wider text-slate-500">{g.group}</div>
          {g.items.map((it) => (
            <div key={it.label} className="flex items-start gap-2 border-b border-white/5 py-1 text-[12px]">
              <span className="w-28 shrink-0 text-slate-500">{it.label}</span>
              <span className="flex-1 text-slate-200">{it.value}</span>
              <Badge ok={it.verified}>{it.verified ? "src" : "est"}</Badge>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

export default function Inspector() {
  const id = useViewer((s) => s.selectedId);
  const part = useViewer((s) => s.parts.find((p) => p.id === s.selectedId));
  const parts = useViewer((s) => s.parts);
  const removed = useViewer((s) => s.removed);
  const ghosted = useViewer((s) => (id ? !!s.ghosted[id] : false));
  const enforce = useViewer((s) => s.enforcePrereqs);
  const st = useViewer.getState;

  return (
    <aside className="flex h-full w-80 shrink-0 flex-col overflow-y-auto border-l border-white/10 bg-[#0e141b]/95" data-testid="inspector">
      {!part ? (
        <SpecSheet />
      ) : (
        <div className="p-3">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Part inspector</div>
          <h2 className="mt-1 text-[15px] font-semibold text-white">{part.name}</h2>
          <div className="mt-0.5 text-[11px] text-slate-400">{part.hondaName ? `Honda: ${part.hondaName}` : "Official Honda description not yet imported"}</div>

          <div className="mt-3 grid grid-cols-4 gap-1">
            {[
              ["Focus", () => st().focus(part.id)],
              ["Isolate", () => st().isolate([part.id])],
              [ghosted ? "Unghost" : "Ghost", () => st().toggleGhost(part.id)],
              ["Remove", () => st().disassemble(part.id)],
            ].map(([label, fn]) => (
              <button
                key={label as string}
                onClick={fn as () => void}
                className={`rounded border px-1 py-1.5 text-[11px] font-medium ${label === "Remove" ? "border-orange-500/40 bg-orange-500/10 text-orange-200 hover:bg-orange-500/20" : "border-white/10 bg-white/5 text-slate-200 hover:bg-white/10"}`}
              >
                {label as string}
              </button>
            ))}
          </div>

          <div className="mt-3">
            <Row k="OEM part #">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono">{part.partNumber ?? "—"}</span>
                {part.partNumber && <Badge ok={part.verified}>{part.verified ? "verified" : "unverified"}</Badge>}
              </div>
            </Row>
            <Row k="Fiche group">
              {part.fiche.code ? (
                <>
                  <span className="font-mono">{part.fiche.code}</span> {part.fiche.name} {!part.fiche.codeVerified && <Badge ok={false}>code unconfirmed</Badge>}
                </>
              ) : (
                <>
                  {part.fiche.name} <span className="text-slate-500">(code not retrieved)</span>
                </>
              )}
            </Row>
            <Row k="Ref #">{part.fiche.ref ?? "—"}</Row>
            <Row k="Quantity">{part.quantity}</Row>
            <Row k="Material">{part.material}</Row>
            <Row k="Source">
              <SourceLink id={part.sourceId} />
              {!part.sourceId && "—"}
            </Row>
            <Row k="Subsystem">
              {part.subsystem} / {part.assembly}
            </Row>
          </div>

          <div className="mt-3 text-[10px] uppercase tracking-wider text-slate-500">Fasteners & torque</div>
          {part.torque.length === 0 && <div className="py-1 text-[12px] text-slate-500">No fastener data yet.</div>}
          {part.torque.map((t, i) => (
            <div key={i} className="flex items-center gap-2 border-b border-white/5 py-1.5 text-[12px]">
              <span className="flex-1 text-slate-300">
                {t.item}
                {t.thread && <span className="text-slate-500"> · {t.thread}</span>}
                {t.qty && <span className="text-slate-500"> ×{t.qty}</span>}
              </span>
              <span className="font-mono text-slate-100">{t.torqueNm ?? "—"} N·m</span>
              <Badge ok={t.verified}>{t.verified ? "OEM" : "std"}</Badge>
            </div>
          ))}

          <div className="mt-3 text-[10px] uppercase tracking-wider text-slate-500">Teardown prerequisites</div>
          {part.prerequisites.length === 0 ? (
            <div className="py-1 text-[12px] text-slate-500">None — can be removed directly.</div>
          ) : (
            <div className="flex flex-wrap gap-1 py-1">
              {part.prerequisites.map((pid) => {
                const done = removed.includes(pid);
                const pp = parts.find((x) => x.id === pid);
                return (
                  <button
                    key={pid}
                    onClick={() => st().select(pid)}
                    className={`rounded px-1.5 py-0.5 text-[11px] ${done ? "bg-emerald-500/10 text-emerald-300 line-through" : "bg-red-500/10 text-red-300"}`}
                  >
                    {pp?.name ?? pid}
                  </button>
                );
              })}
            </div>
          )}
          {blockingParts(part.id, removed).length > 0 && (
            <button
              onClick={() => removalSequence(part.id, removed).forEach((pid) => st().disassemble(pid))}
              className="mt-1 w-full rounded border border-sky-500/30 bg-sky-500/10 py-1.5 text-[11px] text-sky-200 hover:bg-sky-500/20"
              title="Removes every blocking part in teardown order"
            >
              Auto-teardown to this part ({removalSequence(part.id, removed).length} steps)
            </button>
          )}
          {!enforce && <div className="mt-1 text-[11px] text-amber-300">Free-inspect override on: prerequisites are not enforced.</div>}
          {part.notes && <div className="mt-3 rounded bg-white/5 p-2 text-[11px] leading-relaxed text-slate-400">{part.notes}</div>}
        </div>
      )}
    </aside>
  );
}
