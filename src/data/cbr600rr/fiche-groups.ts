/**
 * Honda fiche groups for the 2012 CBR600RR (non-ABS).
 *
 * Group NAMES were all retrieved (source: msp-2012-f15-menu). Group CODES are
 * only filled where a retrieved URL/page showed them for this exact model;
 * everything else is `code: null` — do not guess codes. Use the fiche importer
 * (Import → CSV/JSON) to bring in a dealer export that has the codes.
 */
export interface FicheGroup {
  name: string;
  kind: "E" | "F";
  code: string | null;
  codeVerified: boolean;
  sourceId?: string;
}

const known: Record<string, { code: string; sourceId: string; verified: boolean }> = {
  TRANSMISSION: { code: "E-15", sourceId: "msp-2012-e15", verified: true },
  "THROTTLE BODY": { code: "E-18", sourceId: "msp-2012-e18", verified: true },
  "CRANKSHAFT & PISTON": { code: "E-14", sourceId: "msp-2011-e14", verified: false }, // 2011 page
  "FRONT WHEEL": { code: "F-10", sourceId: "msp-2012-f10", verified: true },
  SEAT: { code: "F-15", sourceId: "msp-2012-f15-menu", verified: true },
  "REAR COWL": { code: "F-16", sourceId: "msp-2012-f16", verified: true },
  STAND: { code: "F-21", sourceId: "msp-2012-f21", verified: true },
  "REAR CUSHION": { code: "F-23", sourceId: "msp-2012-f23", verified: true },
  "WIRE HARNESS": { code: "F-28", sourceId: "msp-2012-f28", verified: true },
  TOOLS: { code: "F-30", sourceId: "msp-2012-f15-menu", verified: true },
  RADIATOR: { code: "F-31", sourceId: "msp-2012-f31", verified: true },
  "LOWER COWL (R.)": { code: "F-33", sourceId: "msp-2012-f33", verified: true },
  "MARK & STRIPE": { code: "F-35-1", sourceId: "msp-2012-f15-menu", verified: true },
};

const ENGINE_GROUPS = [
  "CYLINDER HEAD COVER",
  "CYLINDER HEAD",
  "CAMSHAFT & VALVE",
  "CAM CHAIN TENSIONER",
  "RIGHT CRANKCASE COVER",
  "GENERATOR COVER",
  "GENERATOR",
  "STARTING CLUTCH",
  "STARTING MOTOR",
  "CLUTCH",
  "CRANKCASE",
  "CRANKSHAFT & PISTON",
  "TRANSMISSION",
  "GEARSHIFT DRUM",
  "OIL PAN & OIL PUMP",
  "WATER PUMP",
  "THERMOSTAT",
  "THROTTLE BODY",
  "FUEL INJECTOR",
  "AIR CLEANER",
  "AIR INJECTION & CONTROL VALVE",
];

const FRAME_GROUPS = [
  "UPPER COWL",
  "HEADLIGHT",
  "METER (KMH)",
  "METER (MPH)",
  "HANDLE PIPE & TOP BRIDGE",
  "HANDLE LEVER & SWITCH CABLE",
  "FRONT BRAKE MASTER CYLINDER",
  "FRONT BRAKE CALIPER",
  "FRONT FORK",
  "STEERING STEM",
  "STEERING DAMPER",
  "FRONT FENDER",
  "FRONT WHEEL",
  "FUEL TANK",
  "SEAT",
  "REAR COWL",
  "REAR FENDER",
  "TAILLIGHT",
  "WINKER",
  "STAND",
  "STEP",
  "BRAKE PEDAL & CHANGE PEDAL",
  "REAR CUSHION",
  "SWINGARM",
  "REAR WHEEL",
  "REAR BRAKE CALIPER",
  "REAR BRAKE MASTER CYLINDER",
  "EXHAUST MUFFLER",
  "SERVO MOTOR",
  "BATTERY",
  "WIRE HARNESS",
  "SUB HARNESS",
  "TOOLS",
  "RADIATOR",
  "LOWER COWL (L.)",
  "LOWER COWL (R.)",
  "MARK & STRIPE",
  "CAUTION LABEL",
  "FRAME BODY",
];

function mk(name: string, kind: "E" | "F"): FicheGroup {
  const k = known[name];
  return k
    ? { name, kind, code: k.code, codeVerified: k.verified, sourceId: k.sourceId }
    : { name, kind, code: null, codeVerified: false };
}

export const FICHE_GROUPS: FicheGroup[] = [
  ...ENGINE_GROUPS.map((n) => mk(n, "E")),
  ...FRAME_GROUPS.map((n) => mk(n, "F")),
];

export function ficheRef(name: string, ref: string | null = null) {
  const g = FICHE_GROUPS.find((f) => f.name === name);
  return {
    name,
    code: g?.code ?? null,
    codeVerified: g?.codeVerified ?? false,
    ref,
  };
}
