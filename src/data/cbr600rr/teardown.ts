/**
 * Teardown graph helpers (pure functions over PARTS.prerequisites).
 */
import { PARTS, PART_INDEX } from "./parts";

/** Direct prerequisites that are still installed. */
export function blockingParts(id: string, removed: Iterable<string>): string[] {
  const r = new Set(removed);
  const part = PART_INDEX[id];
  if (!part) return [];
  return part.prerequisites.filter((p) => PART_INDEX[p] && !r.has(p));
}

/** Full ordered removal sequence needed to extract `id` (topological, outermost first). */
export function removalSequence(id: string, removed: Iterable<string> = []): string[] {
  const done = new Set(removed);
  const out: string[] = [];
  const visiting = new Set<string>();
  const visit = (pid: string) => {
    if (done.has(pid) || visiting.has(pid)) return;
    visiting.add(pid);
    for (const pre of PART_INDEX[pid]?.prerequisites ?? []) visit(pre);
    visiting.delete(pid);
    if (!done.has(pid)) {
      done.add(pid);
      out.push(pid);
    }
  };
  visit(id);
  return out;
}

/** Throws on unknown ids or cycles — used by scripts/validate-data.ts. */
export function validateGraph(): string[] {
  const errors: string[] = [];
  const state = new Map<string, 0 | 1 | 2>();
  const dfs = (id: string, path: string[]) => {
    const s = state.get(id);
    if (s === 1) {
      errors.push(`cycle: ${[...path, id].join(" → ")}`);
      return;
    }
    if (s === 2) return;
    state.set(id, 1);
    for (const pre of PART_INDEX[id]?.prerequisites ?? []) {
      if (!PART_INDEX[pre]) errors.push(`${id}: unknown prerequisite "${pre}"`);
      else dfs(pre, [...path, id]);
    }
    state.set(id, 2);
  };
  PARTS.forEach((p) => dfs(p.id, []));
  const ids = new Set<string>();
  PARTS.forEach((p) => {
    if (ids.has(p.id)) errors.push(`duplicate id ${p.id}`);
    ids.add(p.id);
    if (p.verified && !p.sourceId) errors.push(`${p.id}: verified without sourceId`);
    p.torque.forEach((t) => t.verified && !t.sourceId && errors.push(`${p.id}: verified torque without source`));
  });
  return errors;
}
