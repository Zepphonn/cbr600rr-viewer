/**
 * CSV / JSON fiche importer.
 *
 * Accepts dealer exports (Partzilla, CMSNL, bike-parts-honda, MSP…) or your own
 * sheet and turns rows into Partial<PartDef> updates for the store.
 *
 * Recognised columns (case/spacing-insensitive, aliases in COLS):
 *   id, part_number, description, fiche_group, fiche_code, ref, qty,
 *   torque_nm, torque_item, material, verified, source_url, subsystem, assembly, notes
 *
 * Matching order per row: explicit `id` → existing part with same part number →
 * existing part with same fiche group + fuzzy description → new part (only when
 * `subsystem` is given). Integrity: `verified` is honoured only when the row
 * also carries a source_url.
 */
import Papa from "papaparse";
import type { PartDef, SubsystemId, TorqueSpec } from "@/data/cbr600rr/types";
import { SUBSYSTEMS } from "@/data/cbr600rr/parts";

const SUBSYSTEM_IDS = SUBSYSTEMS.map((s) => s.id);

const COLS: Record<string, string[]> = {
  id: ["id", "part_id", "viewer_id"],
  partNumber: ["part_number", "partnumber", "part_no", "pn", "honda_part_number", "oem", "oem_part_number"],
  description: ["description", "name", "part_name", "honda_name", "desc"],
  ficheGroup: ["fiche_group", "group", "diagram", "assembly_name", "section"],
  ficheCode: ["fiche_code", "code", "group_code", "diagram_code"],
  ref: ["ref", "ref_no", "callout", "key", "item"],
  qty: ["qty", "quantity", "q'ty"],
  torqueNm: ["torque_nm", "torque", "nm", "torque_n_m"],
  torqueItem: ["torque_item", "fastener"],
  material: ["material"],
  verified: ["verified"],
  sourceUrl: ["source_url", "source", "url"],
  subsystem: ["subsystem"],
  assembly: ["assembly"],
  notes: ["notes", "remarks"],
};

export interface ImportRow {
  [k: string]: string | number | boolean | null | undefined;
}

export interface ImportResult {
  updates: Partial<PartDef>[];
  matched: { row: number; partId: string; by: string }[];
  unmatched: { row: number; reason: string; raw: ImportRow }[];
  warnings: string[];
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9']+/g, "_").replace(/^_|_$/g, "");
const cleanPn = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, "");
const truthy = (v: unknown) => ["true", "yes", "1", "y", "✓"].includes(String(v ?? "").trim().toLowerCase());

function pick(row: ImportRow, key: keyof typeof COLS): string | undefined {
  for (const alias of COLS[key]) {
    for (const k of Object.keys(row)) {
      if (norm(k) === alias) {
        const v = row[k];
        if (v !== undefined && v !== null && String(v).trim() !== "") return String(v).trim();
      }
    }
  }
  return undefined;
}

function tokens(s: string) {
  return new Set(s.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((t) => t.length > 2));
}
function similarity(a: string, b: string) {
  const A = tokens(a);
  const B = tokens(b);
  if (!A.size || !B.size) return 0;
  let n = 0;
  A.forEach((t) => B.has(t) && n++);
  return n >= 2 ? n / A.size : 0;
}

export function parseFicheText(text: string, fileName = ""): ImportRow[] {
  const trimmed = text.trim();
  if (fileName.endsWith(".json") || trimmed.startsWith("[") || trimmed.startsWith("{")) {
    const data = JSON.parse(trimmed);
    const arr = Array.isArray(data) ? data : Array.isArray(data.parts) ? data.parts : [];
    return arr as ImportRow[];
  }
  const res = Papa.parse<ImportRow>(trimmed, { header: true, skipEmptyLines: true, dynamicTyping: false });
  return res.data;
}

export function mapFicheRows(rows: ImportRow[], existing: PartDef[]): ImportResult {
  const out: ImportResult = { updates: [], matched: [], unmatched: [], warnings: [] };
  const byPn = new Map(existing.filter((p) => p.partNumber).map((p) => [cleanPn(p.partNumber!), p]));
  rows.forEach((row, i) => {
    const id = pick(row, "id");
    const pnRaw = pick(row, "partNumber");
    const pn = pnRaw ? cleanPn(pnRaw) : undefined;
    const desc = pick(row, "description");
    const group = pick(row, "ficheGroup");
    const source = pick(row, "sourceUrl");
    const wantsVerified = truthy(pick(row, "verified"));
    if (wantsVerified && !source) out.warnings.push(`row ${i + 1}: verified=true ignored (no source_url)`);

    let target: PartDef | undefined;
    let by = "";
    if (id) {
      target = existing.find((p) => p.id === id);
      by = "id";
    }
    if (!target && pn && byPn.has(pn)) {
      target = byPn.get(pn);
      by = "part number";
    }
    if (!target && desc) {
      let best: PartDef | undefined;
      let score = 0;
      existing.forEach((p) => {
        if (group && p.fiche.name.toUpperCase() !== group.toUpperCase()) return;
        const s = Math.max(similarity(desc, p.name), similarity(desc, p.hondaName ?? ""));
        if (s > score) {
          score = s;
          best = p;
        }
      });
      if (best && score >= 0.6) {
        target = best;
        by = `description (${Math.round(score * 100)}%)`;
      }
    }

    const upd: Partial<PartDef> = {};
    if (pn) upd.partNumber = pn;
    if (desc) upd.hondaName = desc;
    const qty = pick(row, "qty");
    if (qty && !Number.isNaN(Number(qty))) upd.quantity = Number(qty);
    const material = pick(row, "material");
    if (material) upd.material = material;
    const notes = pick(row, "notes");
    if (notes) upd.notes = notes;
    if (group || pick(row, "ficheCode") || pick(row, "ref")) {
      upd.fiche = {
        name: group ?? target?.fiche.name ?? "IMPORTED",
        code: pick(row, "ficheCode") ?? target?.fiche.code ?? null,
        codeVerified: Boolean(pick(row, "ficheCode") && source),
        ref: pick(row, "ref") ?? target?.fiche.ref ?? null,
      };
    }
    if (pn || pick(row, "verified") !== undefined) upd.verified = Boolean((pn ?? target?.partNumber) && wantsVerified && source);
    if (source) upd.sourceId = source;
    const tq = pick(row, "torqueNm");
    if (tq && !Number.isNaN(Number(tq))) {
      const t: TorqueSpec = {
        item: pick(row, "torqueItem") ?? desc ?? "Fastener",
        torqueNm: Number(tq),
        verified: wantsVerified && Boolean(source),
        sourceId: source,
      };
      upd.torque = [...(target?.torque.filter((x) => x.item !== t.item) ?? []), t];
    }

    if (target) {
      out.updates.push({ ...upd, id: target.id });
      out.matched.push({ row: i + 1, partId: target.id, by });
    } else {
      const subsystem = pick(row, "subsystem") as SubsystemId | undefined;
      if (subsystem && desc && (SUBSYSTEM_IDS as string[]).includes(subsystem)) {
        out.updates.push({
          ...upd,
          id: `import_${pn ?? `${Date.now()}_${i}`}`,
          name: desc,
          subsystem,
          assembly: pick(row, "assembly") ?? "Imported",
        });
        out.matched.push({ row: i + 1, partId: pn ? `import_${pn}` : "(new)", by: "new part" });
      } else out.unmatched.push({ row: i + 1, reason: "no id / part-number / description match (add a subsystem column to create)", raw: row });
    }
  });
  return out;
}

/** Template the UI offers for download. */
export const FICHE_TEMPLATE_CSV = [
  "id,part_number,description,fiche_group,fiche_code,ref,qty,torque_item,torque_nm,material,verified,source_url,subsystem,assembly,notes",
  "valve_cover,,COVER COMP.  CYLINDER HEAD,CYLINDER HEAD COVER,E-1,1,1,Head cover bolt,,,false,,,,",
  ",44301MFJD00,AXLE FR. WHEEL,FRONT WHEEL,F-10,,1,,,,true,https://motorcyclespareparts.eu/en/honda-parts/2012-cbr600rr-motorcycles/f-10-front-wheel,,,",
].join("\n");
