import { validateGraph } from "../src/data/cbr600rr/teardown";
import { PARTS } from "../src/data/cbr600rr/parts";
import { SOURCES } from "../src/data/cbr600rr/sources";
import { CAD_BUILDERS } from "../src/cad/registry";
import { ENGINE_GROUPS, ENGINE_FICHE_SOURCE_ID } from "../src/data/cbr600rr/fiche/engine-2010-aus";

const errors = validateGraph();
PARTS.forEach((p) => {
  if (p.sourceId && !SOURCES[p.sourceId] && !p.sourceId.startsWith("http")) errors.push(`${p.id}: unknown sourceId ${p.sourceId}`);
  if (p.builder && !CAD_BUILDERS[p.builder]) errors.push(`${p.id}: no CAD builder "${p.builder}"`);
});
if (!SOURCES[ENGINE_FICHE_SOURCE_ID]) errors.push(`engine fiche: unknown source ${ENGINE_FICHE_SOURCE_ID}`);
const ids = new Set(PARTS.map((p) => p.id));
ENGINE_GROUPS.forEach((g) => {
  g.partIds.forEach((id) => !ids.has(id) && errors.push(`engine fiche ${g.code}: unknown part id ${id}`));
  g.rows.forEach(([ref, pn]) => !/^[0-9A-Z]{7,13}$/.test(pn) && errors.push(`engine fiche ${g.code} ref ${ref}: odd part number "${pn}"`));
});
console.log(`engine fiche: ${ENGINE_GROUPS.length} groups · ${ENGINE_GROUPS.reduce((n, g) => n + g.rows.length, 0)} rows (2010 AUS, unverified for 2012)`);
const verified = PARTS.filter((p) => p.verified).length;
console.log(`${PARTS.length} parts · ${verified} verified OEM numbers · ${PARTS.filter((p) => p.partNumber && !p.verified).length} unverified numbers`);
if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log("data OK");
