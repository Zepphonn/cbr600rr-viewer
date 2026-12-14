import { validateGraph } from "../src/data/cbr600rr/teardown";
import { PARTS } from "../src/data/cbr600rr/parts";
import { SOURCES } from "../src/data/cbr600rr/sources";
import { CAD_BUILDERS } from "../src/cad/registry";

const errors = validateGraph();
PARTS.forEach((p) => {
  if (p.sourceId && !SOURCES[p.sourceId] && !p.sourceId.startsWith("http")) errors.push(`${p.id}: unknown sourceId ${p.sourceId}`);
  if (p.builder && !CAD_BUILDERS[p.builder]) errors.push(`${p.id}: no CAD builder "${p.builder}"`);
});
const verified = PARTS.filter((p) => p.verified).length;
console.log(`${PARTS.length} parts · ${verified} verified OEM numbers · ${PARTS.filter((p) => p.partNumber && !p.verified).length} unverified numbers`);
if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log("data OK");
