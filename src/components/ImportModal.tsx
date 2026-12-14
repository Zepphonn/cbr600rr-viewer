"use client";
import { useState } from "react";
import * as THREE from "three";
import { useViewer } from "@/store/viewer-store";
import { parseFicheText, mapFicheRows, FICHE_TEMPLATE_CSV, type ImportResult } from "@/lib/fiche-importer";
import { buildGlbMap, loadGlb } from "@/lib/glb-mapper";

export default function ImportModal() {
  const open = useViewer((s) => s.importOpen);
  const parts = useViewer((s) => s.parts);
  const [tab, setTab] = useState<"fiche" | "glb">("fiche");
  const [text, setText] = useState("");
  const [fileName, setFileName] = useState("");
  const [result, setResult] = useState<ImportResult | null>(null);
  const [applied, setApplied] = useState<string | null>(null);
  const [glbUrl, setGlbUrl] = useState("/models/cbr600rr.glb");
  const [mapText, setMapText] = useState("");
  const [glbMsg, setGlbMsg] = useState<string | null>(null);
  const [hideProc, setHideProc] = useState(true);
  const st = useViewer.getState;
  if (!open) return null;

  const analyse = () => {
    try {
      const rows = parseFicheText(text, fileName);
      setResult(mapFicheRows(rows, parts));
      setApplied(null);
    } catch (e) {
      setResult({ updates: [], matched: [], unmatched: [], warnings: [`Parse error: ${(e as Error).message}`] });
    }
  };

  const loadModel = async (url: string, name: string) => {
    setGlbMsg("Loading…");
    try {
      const scene = await loadGlb(url);
      const explicit = mapText.trim() ? (JSON.parse(mapText) as Record<string, string>) : {};
      const r = buildGlbMap(scene, parts, explicit);
      scene.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
      st().setGlb({ url, fileName: name, map: r.map, hideProcedural: hideProc, scale: r.scale });
      setGlbMsg(
        `Bound ${Object.keys(r.map).length} nodes to parts (scale ×${r.scale}). Unmatched meshes: ${r.unmatchedNodes.length}${r.unmatchedNodes.length ? ` (e.g. ${r.unmatchedNodes.slice(0, 5).join(", ")})` : ""}. Parts without a mesh: ${r.unmappedParts.length}.`,
      );
    } catch (e) {
      setGlbMsg(`Failed: ${(e as Error).message}`);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-6" onClick={() => st().setImportOpen(false)}>
      <div className="max-h-full w-[720px] overflow-y-auto rounded-lg border border-white/10 bg-[#0f151c] p-4 text-slate-200 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center gap-2">
          <h3 className="text-[14px] font-semibold">Import</h3>
          {(["fiche", "glb"] as const).map((t) => (
            <button key={t} onClick={() => setTab(t)} className={`rounded px-2 py-1 text-[12px] ${tab === t ? "bg-sky-500/20 text-sky-100" : "text-slate-400 hover:bg-white/5"}`}>
              {t === "fiche" ? "Fiche CSV / JSON" : ".glb / .gltf model"}
            </button>
          ))}
          <button className="ml-auto text-slate-400 hover:text-white" onClick={() => st().setImportOpen(false)}>
            ✕
          </button>
        </div>

        {tab === "fiche" ? (
          <div className="space-y-2 text-[12px]">
            <p className="text-slate-400">
              Paste or load a dealer fiche export. Rows match by <code>id</code>, then part number, then fiche group + description. <code>verified</code> is only accepted
              together with a <code>source_url</code>.
            </p>
            <div className="flex gap-2">
              <input
                type="file"
                accept=".csv,.json,.txt"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  setFileName(f.name);
                  setText(await f.text());
                }}
                className="text-[11px]"
              />
              <a
                className="ml-auto rounded bg-white/5 px-2 py-1 text-[11px] hover:bg-white/10"
                href={`data:text/csv;charset=utf-8,${encodeURIComponent(FICHE_TEMPLATE_CSV)}`}
                download="cbr600rr-fiche-template.csv"
              >
                Download template
              </a>
            </div>
            <textarea value={text} onChange={(e) => setText(e.target.value)} rows={8} className="w-full rounded border border-white/10 bg-black/40 p-2 font-mono text-[11px]" placeholder={FICHE_TEMPLATE_CSV} />
            <div className="flex gap-2">
              <button onClick={analyse} className="rounded bg-sky-600 px-3 py-1 text-[12px] text-white hover:bg-sky-500">
                Analyse
              </button>
              {result && result.updates.length > 0 && (
                <button
                  onClick={() => {
                    const r = st().mergeParts(result.updates);
                    setApplied(`Applied: ${r.updated} updated, ${r.added} added.`);
                  }}
                  className="rounded bg-emerald-600 px-3 py-1 text-[12px] text-white hover:bg-emerald-500"
                >
                  Apply {result.updates.length} updates
                </button>
              )}
            </div>
            {applied && <div className="text-emerald-300">{applied}</div>}
            {result && (
              <div className="space-y-1 rounded bg-black/30 p-2 text-[11px]">
                <div>
                  Matched {result.matched.length} · unmatched {result.unmatched.length}
                </div>
                {result.warnings.map((w, i) => (
                  <div key={i} className="text-amber-300">
                    {w}
                  </div>
                ))}
                {result.matched.slice(0, 30).map((m) => (
                  <div key={m.row} className="text-slate-400">
                    row {m.row} → <span className="text-slate-200">{m.partId}</span> ({m.by})
                  </div>
                ))}
                {result.unmatched.slice(0, 20).map((u) => (
                  <div key={u.row} className="text-red-300">
                    row {u.row}: {u.reason}
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-2 text-[12px]">
            <p className="text-slate-400">
              Drop a model into <code>/public/models/</code> and load it by URL, or pick a local file. Node names are matched to part ids (exact id, Honda part number, or
              name tokens). Optional explicit map JSON: <code>{`{"NodeName": "valve_cover"}`}</code>. Metre/centimetre exports are auto-scaled to mm.
            </p>
            <div className="flex gap-2">
              <input value={glbUrl} onChange={(e) => setGlbUrl(e.target.value)} className="flex-1 rounded border border-white/10 bg-black/40 px-2 py-1 font-mono text-[11px]" />
              <button onClick={() => loadModel(glbUrl, glbUrl)} className="rounded bg-sky-600 px-3 py-1 text-white hover:bg-sky-500">
                Load URL
              </button>
            </div>
            <input
              type="file"
              accept=".glb,.gltf"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) loadModel(URL.createObjectURL(f), f.name);
              }}
              className="text-[11px]"
            />
            <textarea value={mapText} onChange={(e) => setMapText(e.target.value)} rows={4} placeholder='{"Engine_Cover_Mesh": "valve_cover"}' className="w-full rounded border border-white/10 bg-black/40 p-2 font-mono text-[11px]" />
            <label className="flex items-center gap-2 text-slate-300">
              <input type="checkbox" checked={hideProc} onChange={(e) => setHideProc(e.target.checked)} /> Hide procedural geometry for parts the model covers
            </label>
            {glbMsg && <div className="rounded bg-black/30 p-2 text-[11px] text-slate-300">{glbMsg}</div>}
            <button onClick={() => st().setGlb(null)} className="rounded bg-white/5 px-2 py-1 text-[11px] hover:bg-white/10">
              Remove imported model
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
