/**
 * Data model for the CBR600RR (PC40) parts & teardown database.
 *
 * Integrity rule: `verified: true` ONLY when the value was read from a
 * retrieved source listed in /reference/data-sources.md (referenced by
 * `sourceId`). Everything else is `verified: false`.
 */

export type Vec3 = [number, number, number];

export type SubsystemId =
  | "engine"
  | "intake"
  | "cooling"
  | "frame"
  | "bodywork"
  | "suspension"
  | "brakes"
  | "wheels"
  | "drivetrain"
  | "electronics"
  | "exhaust";

export interface Subsystem {
  id: SubsystemId;
  label: string;
  /** Extraction direction for the subsystem-level explode button. */
  explodeBias: Vec3;
}

export interface SourceRef {
  id: string;
  title: string;
  url: string;
  retrieved: string; // ISO date
  covers: string;
}

export interface FicheGroupRef {
  /** Honda fiche group name, e.g. "CRANKSHAFT & PISTON". */
  name: string;
  /** Fiche code e.g. "E-14". null when not confirmed for this model. */
  code: string | null;
  codeVerified: boolean;
  /** Callout / listing reference on the source page (may be listing order). */
  ref: string | null;
}

export interface TorqueSpec {
  item: string;
  thread?: string; // e.g. "M6x1.0"
  qty?: number;
  torqueNm: number | null;
  verified: boolean;
  sourceId?: string;
  note?: string;
}

export interface ExplodeSpec {
  /** Unit-ish direction in bike space (+X forward, +Y up, +Z right side). */
  vector: Vec3;
  /** Travel at 100% explode, in mm. */
  distance: number;
  /** Euler rotation (radians) applied progressively about the part centre. */
  rotation?: Vec3;
}

export interface PartDef {
  id: string;
  /** Display name used in the tree. */
  name: string;
  /** Official Honda parts-list description when retrieved. */
  hondaName: string | null;
  subsystem: SubsystemId;
  /** Assembly (tree folder) inside the subsystem. */
  assembly: string;
  fiche: FicheGroupRef;
  /** Honda OEM part number (no dashes, as listed by Honda dealers). */
  partNumber: string | null;
  /** true only when partNumber was confirmed for the 2012 CBR600RR. */
  verified: boolean;
  sourceId?: string;
  quantity: number;
  material: string;
  torque: TorqueSpec[];
  /** Part ids that must be removed first (teardown graph edges). */
  prerequisites: string[];
  explode: ExplodeSpec;
  /** Key in the /src/cad registry that builds this part's geometry. */
  builder: string;
  notes?: string;
}

export interface SpecValue {
  label: string;
  value: string;
  verified: boolean;
  sourceId?: string;
}
