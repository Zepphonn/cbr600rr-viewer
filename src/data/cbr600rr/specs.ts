import type { SpecValue } from "./types";

/**
 * Model-level specification sheet. Every number used by /src/cad/layout.ts to
 * place hardware comes from here (or is explicitly flagged as an estimate there).
 */
export const PC40_SPECS = {
  model: "2012 Honda CBR600RR (PC40)",
  engine: {
    displacementCc: 599,
    boreMm: 67.0,
    strokeMm: 42.5,
    compression: 12.2,
    throttleBodyMm: 40,
    cylinders: 4,
    valvesPerCyl: 4,
  },
  transmission: {
    gearRatios: [2.75, 2.0, 1.666, 1.444, 1.304, 1.208],
    primaryReduction: 2.111,
    finalReduction: 2.562, // 41/16
    chain: "#525 O-ring",
  },
  chassis: {
    lengthMm: 2010,
    widthMm: 685,
    heightMm: 1105,
    wheelbaseMm: 1375,
    rakeDeg: 23.5,
    trailMm: 97.7,
    seatHeightMm: 820,
    groundClearanceMm: 135,
    fuelL: 18,
  },
  suspension: { forkTubeMm: 41, frontTravelMm: 120, rearTravelMm: 130 },
  brakes: { frontDiscMm: 310, frontDiscThkMm: 4.5, rearDiscMm: 220, rearDiscThkMm: 5 },
  tyres: { front: "120/70ZR-17", rear: "180/55ZR-17" },
} as const;

export const SPEC_SHEET: { group: string; items: SpecValue[] }[] = [
  {
    group: "Engine",
    items: [
      { label: "Type", value: "599 cc liquid-cooled DOHC 16-valve inline-4", verified: true, sourceId: "honda-us-2012-spec" },
      { label: "Bore × stroke", value: "67.0 × 42.5 mm", verified: true, sourceId: "owners-manual-pc40-specs" },
      { label: "Compression", value: "12.2 : 1", verified: true, sourceId: "owners-manual-pc40-specs" },
      { label: "Induction", value: "PGM-DSFI, 40 mm throttle bodies, 12-hole injectors", verified: true, sourceId: "honda-us-2012-spec" },
      { label: "Clutch", value: "Wet multiplate, coil springs", verified: false },
      { label: "Gearbox", value: "Close-ratio 6-speed: 2.750 / 2.000 / 1.666 / 1.444 / 1.304 / 1.208", verified: true, sourceId: "owners-manual-pc40-specs" },
      { label: "Primary / final", value: "2.111 / 2.562", verified: true, sourceId: "owners-manual-pc40-specs" },
      { label: "Final drive", value: "#525 O-ring chain", verified: true, sourceId: "honda-us-2012-spec" },
    ],
  },
  {
    group: "Chassis",
    items: [
      { label: "Frame", value: "Fine die-cast aluminium twin-spar (diamond)", verified: true, sourceId: "motoplanete-2012" },
      { label: "L × W × H", value: "2,010 × 685 × 1,105 mm (EU)", verified: true, sourceId: "motoplanete-2012" },
      { label: "Wheelbase", value: "1,375 mm", verified: true, sourceId: "owners-manual-pc40-specs" },
      { label: "Rake / trail", value: "23.5° / 97.7 mm", verified: true, sourceId: "honda-us-2012-spec" },
      { label: "Seat height", value: "820 mm", verified: true, sourceId: "motoplanete-2012" },
      { label: "Ground clearance", value: "135 mm", verified: true, sourceId: "owners-manual-pc40-specs" },
      { label: "Fuel", value: "18.0 L", verified: true, sourceId: "owners-manual-pc40-specs" },
      { label: "Battery", value: "YTZ10S 12 V 8.6 Ah", verified: true, sourceId: "owners-manual-pc40-specs" },
    ],
  },
  {
    group: "Suspension & brakes",
    items: [
      { label: "Front", value: "41 mm inverted HMAS cartridge fork, 120 mm travel", verified: true, sourceId: "honda-us-2012-spec" },
      { label: "Rear", value: "Unit Pro-Link HMAS shock, 130 mm travel", verified: true, sourceId: "honda-us-2012-spec" },
      { label: "Front brake", value: "2 × 310 mm floating discs, radial 4-piston", verified: true, sourceId: "honda-us-2012-spec" },
      { label: "Front disc thickness", value: "4.5 mm", verified: false },
      { label: "Rear brake", value: "220 mm disc, single-piston caliper", verified: true, sourceId: "motorcyclespecs-2012" },
      { label: "Rear disc thickness", value: "5 mm", verified: false },
      { label: "Tyres", value: "120/70ZR-17 · 180/55ZR-17", verified: true, sourceId: "honda-us-2012-spec" },
    ],
  },
];
