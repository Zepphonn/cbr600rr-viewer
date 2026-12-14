/**
 * PC40 parts catalogue + teardown graph.
 *
 * - partNumber/verified come ONLY from sources in ./sources.ts. A number that
 *   was confirmed for a sibling model/year is kept with verified:false and a note.
 * - torque: values from the owner's manual are verified; everything else is the
 *   Honda standard value for the thread size (verified:false) until the PC40
 *   service manual is imported.
 * - explode.vector is in bike space (+X fwd, +Y up, +Z right); distance in mm.
 */
import type { PartDef, TorqueSpec, Subsystem, Vec3 } from "./types";
import { ficheRef } from "./fiche-groups";

export const SUBSYSTEMS: Subsystem[] = [
  { id: "engine", label: "Engine internals", explodeBias: [0.2, 1, 0] },
  { id: "intake", label: "Fuel & intake", explodeBias: [0, 1, 0] },
  { id: "cooling", label: "Cooling", explodeBias: [1, 0, 0] },
  { id: "frame", label: "Frame & controls", explodeBias: [0, 1, 0] },
  { id: "bodywork", label: "Bodywork", explodeBias: [0, 0, 1] },
  { id: "suspension", label: "Suspension", explodeBias: [0, 0, 1] },
  { id: "brakes", label: "Brakes", explodeBias: [0, 0, 1] },
  { id: "wheels", label: "Wheels & tyres", explodeBias: [1, 0, 0] },
  { id: "drivetrain", label: "Drivetrain", explodeBias: [0, 0, -1] },
  { id: "electronics", label: "Electronics", explodeBias: [0, 1, 0] },
  { id: "exhaust", label: "4-2-1 under-seat exhaust", explodeBias: [0, -1, 0] },
];

const CYL: Vec3 = [0.53, 0.848, 0]; // cylinder axis (32° forward tilt)

const STD: Record<string, number> = { M5: 5, M6: 12, M8: 26, M10: 39, M12: 54 };
function std(item: string, thread: keyof typeof STD, qty?: number): TorqueSpec {
  return { item, thread, qty, torqueNm: STD[thread], verified: false, sourceId: "honda-std-torque", note: "Honda standard value for thread size — confirm in PC40 service manual" };
}
function om(item: string, nm: number, thread?: string): TorqueSpec {
  return { item, thread, torqueNm: nm, verified: true, sourceId: "owners-manual-pc40-torque" };
}

type PartInput = Omit<PartDef, "fiche" | "builder" | "verified" | "partNumber" | "torque" | "prerequisites" | "quantity" | "hondaName"> & {
  group: string;
  ref?: string | null;
  pn?: string | null;
  verified?: boolean;
  torque?: TorqueSpec[];
  pre?: string[];
  qty?: number;
  hondaName?: string | null;
};

function p(i: PartInput): PartDef {
  return {
    id: i.id,
    name: i.name,
    hondaName: i.hondaName ?? null,
    subsystem: i.subsystem,
    assembly: i.assembly,
    fiche: ficheRef(i.group, i.ref ?? null),
    partNumber: i.pn ?? null,
    verified: Boolean(i.pn) && Boolean(i.verified),
    sourceId: i.sourceId,
    quantity: i.qty ?? 1,
    material: i.material,
    torque: i.torque ?? [],
    prerequisites: i.pre ?? [],
    explode: i.explode,
    builder: i.id,
    notes: i.notes,
  };
}

export const PARTS: PartDef[] = [
  // ======================= ENGINE ========================================
  p({ id: "valve_cover", name: "Cylinder head cover", pn: "12310MFJD02", verified: true, sourceId: "rz-2012-head-cover", hondaName: "Cover, Cylinder Head", subsystem: "engine", assembly: "Cylinder head", group: "CYLINDER HEAD COVER", material: "Cast light alloy, painted", torque: [std("Head cover bolts", "M6", 8)], pre: ["fuel_tank", "airbox", "ignition_coils", "tank_cover"], explode: { vector: CYL, distance: 420 } }),
  p({ id: "ignition_coils", name: "Direct ignition coils ×4", subsystem: "electronics", assembly: "Ignition", group: "WIRE HARNESS", qty: 4, material: "Epoxy / PBT housing", pre: ["fuel_tank", "airbox"], explode: { vector: CYL, distance: 520 } }),
  p({ id: "spark_plugs", name: "Spark plugs ×4", subsystem: "engine", assembly: "Cylinder head", group: "CYLINDER HEAD", qty: 4, material: "Iridium tip, steel shell", torque: [std("Spark plug", "M10", 4)], pre: ["ignition_coils"], explode: { vector: CYL, distance: 470 }, notes: "Torque listed is the M10 standard bolt value — plugs have a dedicated spec in the service manual." }),
  p({ id: "camshafts", name: "Camshafts (IN / EX) + cam chain", subsystem: "engine", assembly: "Cylinder head", group: "CAMSHAFT & VALVE", qty: 2, material: "Chilled cast/forged steel", torque: [std("Camshaft holder bolts", "M6", 20)], pre: ["valve_cover"], explode: { vector: CYL, distance: 320 } }),
  p({ id: "valve_train", name: "Valves, springs, buckets ×16", subsystem: "engine", assembly: "Cylinder head", group: "CAMSHAFT & VALVE", qty: 16, material: "Steel (IN) / heat-resistant steel (EX)", pre: ["camshafts"], explode: { vector: CYL, distance: 230 } }),
  p({ id: "cylinder_head", name: "Cylinder head", subsystem: "engine", assembly: "Cylinder head", group: "CYLINDER HEAD", material: "Cast aluminium", torque: [std("Head bolts (M9, oiled)", "M10", 10)], pre: ["camshafts", "throttle_bodies", "exhaust_headers", "radiator_hoses", "spark_plugs"], explode: { vector: CYL, distance: 160 } }),
  p({ id: "upper_crankcase", name: "Upper crankcase / cylinder block", subsystem: "engine", assembly: "Crankcase", group: "CRANKCASE", material: "Die-cast aluminium, sleeved bores", pre: ["cylinder_head", "pistons", "crankshaft", "mainshaft", "countershaft", "starter_motor"], explode: { vector: [0, 1, 0], distance: 60 }, notes: "Engine stays in the frame in this teardown; the upper case is last out." }),
  p({ id: "pistons", name: "Pistons, rings & pins ×4", hondaName: "Piston (Std.)", subsystem: "engine", assembly: "Bottom end", group: "CRANKSHAFT & PISTON", pn: "13101MFJA40", verified: false, sourceId: "msp-2011-e14", qty: 4, material: "Forged aluminium", pre: ["cylinder_head", "conrods"], explode: { vector: CYL, distance: 110 }, notes: "13101MFJA40 confirmed on the 2011 (PC40) fiche; 2012 applicability not yet confirmed. Rings 13011MFJD00, pin 13111MFJA40, clip 13112MFJD00 (same source)." }),
  p({ id: "conrods", name: "Connecting rods ×4", hondaName: "Rod Assy., Connecting", subsystem: "engine", assembly: "Bottom end", group: "CRANKSHAFT & PISTON", pn: "13210MFJD00", verified: false, sourceId: "msp-2011-e14", qty: 4, material: "Forged steel, cracked cap", torque: [std("Conrod bolts (angle-torque in SM)", "M8", 8)], pre: ["lower_crankcase"], explode: { vector: [0.2, -1, 0], distance: 140 }, notes: "From 2011 PC40 fiche. Conrod bolt 13213MEE300. Big-end shells colour-coded A–C." }),
  p({ id: "crankshaft", name: "Crankshaft", hondaName: "Crankshaft Comp.", subsystem: "engine", assembly: "Bottom end", group: "CRANKSHAFT & PISTON", pn: "13310MFJD01", verified: false, sourceId: "msp-2011-e14", material: "Forged steel, 180° crankpins", pre: ["lower_crankcase", "conrods", "generator", "clutch_pack"], explode: { vector: [0, -1, 0], distance: 260 }, notes: "13310MFJD00 / 13310MFJD01 listed on the 2011 page. Timing sprocket 17T (14312MEL000)." }),
  p({ id: "lower_crankcase", name: "Lower crankcase half", subsystem: "engine", assembly: "Crankcase", group: "CRANKCASE", material: "Die-cast aluminium", torque: [std("Lower case bolts", "M8", 10)], pre: ["oil_pan", "oil_pump", "water_pump", "exhaust_collector"], explode: { vector: [0, -1, 0], distance: 200 } }),
  p({ id: "oil_pan", name: "Oil pan + filter", subsystem: "engine", assembly: "Lubrication", group: "OIL PAN & OIL PUMP", material: "Cast aluminium", torque: [om("Engine oil drain bolt", 30, "M12"), om("Oil filter", 26)], pre: ["lower_cowl_l", "lower_cowl_r", "exhaust_headers", "exhaust_collector"], explode: { vector: [0, -1, 0], distance: 300 } }),
  p({ id: "oil_pump", name: "Oil pump & strainer", subsystem: "engine", assembly: "Lubrication", group: "OIL PAN & OIL PUMP", material: "Aluminium body, steel rotors", pre: ["oil_pan"], explode: { vector: [0, -1, 0.3], distance: 240 } }),
  p({ id: "water_pump", name: "Water pump", subsystem: "cooling", assembly: "Coolant circuit", group: "WATER PUMP", material: "Aluminium cover, steel impeller", torque: [std("Pump cover bolts", "M6", 4)], pre: ["lower_cowl_l", "radiator_hoses"], explode: { vector: [0.2, -0.3, -1], distance: 260 } }),
  p({ id: "right_crankcase_cover", name: "Right crankcase (clutch) cover", subsystem: "engine", assembly: "Clutch & covers", group: "RIGHT CRANKCASE COVER", material: "Cast alloy, painted", torque: [std("Cover bolts", "M6", 11)], pre: ["lower_cowl_r", "middle_cowl_r", "footpegs"], explode: { vector: [0, 0, 1], distance: 380 } }),
  p({ id: "clutch_pack", name: "Clutch pack (wet, 5 coil springs)", pn: "22100MFJD00", verified: true, sourceId: "rz-2012-clutch", hondaName: "Outer, Clutch", subsystem: "engine", assembly: "Clutch & covers", group: "CLUTCH", material: "Al basket, friction/steel plates", torque: [std("Clutch spring bolts", "M6", 5)], pre: ["right_crankcase_cover"], explode: { vector: [0, 0, 1], distance: 280 } }),
  p({ id: "generator_cover", name: "Left crankcase (ACG) cover", subsystem: "engine", assembly: "Clutch & covers", group: "GENERATOR COVER", material: "Cast alloy, painted", torque: [std("Cover bolts", "M6", 8)], pre: ["lower_cowl_l", "middle_cowl_l"], explode: { vector: [0, 0, -1], distance: 380 } }),
  p({ id: "generator", name: "Generator (ACG rotor & stator)", subsystem: "electronics", assembly: "Charging", group: "GENERATOR", material: "Steel rotor, copper stator", pre: ["generator_cover"], explode: { vector: [0, 0, -1], distance: 280 } }),
  p({ id: "starter_motor", name: "Starter motor", subsystem: "electronics", assembly: "Charging", group: "STARTING MOTOR", material: "Steel housing", torque: [std("Starter mount bolts", "M6", 2)], pre: ["airbox", "throttle_bodies"], explode: { vector: [-0.3, 1, -0.6], distance: 300 } }),
  p({ id: "mainshaft", name: "Mainshaft & gears", pn: "23211MFJD00", verified: true, sourceId: "msp-2012-e15", hondaName: "Mainshaft (12T)", subsystem: "engine", assembly: "Gearbox", group: "TRANSMISSION", material: "Case-hardened steel", pre: ["lower_crankcase", "clutch_pack"], explode: { vector: [-0.4, -1, 0], distance: 210 }, notes: "Gear radii derived from the verified ratios (2.750 … 1.208); shaft centres are estimated." }),
  p({ id: "countershaft", name: "Countershaft & gears", pn: "23220MFJA40", verified: true, sourceId: "msp-2012-e15", hondaName: "Countershaft Comp.", subsystem: "engine", assembly: "Gearbox", group: "TRANSMISSION", material: "Case-hardened steel", pre: ["lower_crankcase", "front_sprocket"], explode: { vector: [-0.4, -1, 0], distance: 300 } }),
  p({ id: "shift_drum", name: "Gearshift drum & forks", subsystem: "engine", assembly: "Gearbox", group: "GEARSHIFT DRUM", material: "Steel", pre: ["lower_crankcase"], explode: { vector: [-1, -0.6, 0], distance: 240 } }),

  // ======================= INTAKE ========================================
  p({ id: "fuel_tank", name: "Fuel tank (18 L)", subsystem: "intake", assembly: "Fuel", group: "FUEL TANK", material: "Steel, painted", torque: [std("Tank front mount bolts", "M6", 2), std("Filler cap bolts", "M5", 6)], pre: ["seat", "tank_cover"], explode: { vector: [0, 1, 0], distance: 600 } }),
  p({ id: "airbox", name: "Air cleaner & upper injectors", subsystem: "intake", assembly: "Air intake", group: "AIR CLEANER", material: "PP housing, viscous paper element", pre: ["fuel_tank"], explode: { vector: [0, 1, 0], distance: 470 } }),
  p({ id: "throttle_bodies", name: "Throttle bodies Ø40 ×4 + injectors", hondaName: "Throttle Body Assy.", subsystem: "intake", assembly: "Air intake", group: "THROTTLE BODY", ref: "2", pn: "16400MFJD02", verified: true, sourceId: "msp-2012-e18", material: "Die-cast aluminium", pre: ["airbox"], explode: { vector: [-0.4, 1, 0], distance: 360 }, notes: "Fuel injector assy. 16450MFJD01, idle air control motor 16430MFJD01 (same E-18 page). Ref # = listing order on source page." }),

  // ======================= COOLING ========================================
  p({ id: "radiator", name: "Radiator", hondaName: "Radiator Comp.", subsystem: "cooling", assembly: "Coolant circuit", group: "RADIATOR", ref: "1", pn: "19010MFJD01", verified: true, sourceId: "msp-2012-f31", material: "Aluminium core", torque: [std("Radiator mount bolts", "M6", 2)], pre: ["middle_cowl_l", "middle_cowl_r", "lower_cowl_l", "lower_cowl_r", "radiator_hoses", "horn"], explode: { vector: [1, 0.1, 0], distance: 420 }, notes: "Radiator cap 19037MCAG61; shroud 19015MFJD01." }),
  p({ id: "cooling_fan", name: "Cooling fan & motor", hondaName: "Fan Comp., Cooling", subsystem: "cooling", assembly: "Coolant circuit", group: "RADIATOR", ref: "4", pn: "19020MFJD01", verified: true, sourceId: "msp-2012-f31", material: "PP blades, steel motor", pre: ["radiator"], explode: { vector: [1, 0.3, 0], distance: 520 }, notes: "Fan motor assy. 19030MFJD01." }),
  p({ id: "radiator_hoses", name: "Radiator hoses", hondaName: "Hose, R. Radiator Upper", subsystem: "cooling", assembly: "Coolant circuit", group: "RADIATOR", ref: "23", pn: "19502MFJD00", verified: true, sourceId: "msp-2012-f31", qty: 4, material: "EPDM", pre: ["lower_cowl_l", "lower_cowl_r"], explode: { vector: [0.6, 0.4, 0], distance: 260 }, notes: "Representative number shown = right upper hose. Others: 19503MFJD00 (R lower), 19511MFJD00 (L upper), 19512MFJD00 (L lower)." }),
  p({ id: "reserve_tank", name: "Coolant reserve tank", hondaName: "Tank, Radiator Reserve", subsystem: "cooling", assembly: "Coolant circuit", group: "RADIATOR", ref: "12", pn: "19101MFJA40", verified: true, sourceId: "msp-2012-f31", material: "Translucent PP", pre: ["lower_cowl_r"], explode: { vector: [0.3, 0, 1], distance: 300 } }),

  // ======================= FRAME ==========================================
  p({ id: "main_frame", name: "Main frame (twin-spar)", hondaName: "Body Set, Frame", subsystem: "frame", assembly: "Frame", group: "FRAME BODY", pn: "50010MFJD50ZA", verified: false, sourceId: "msp-2012ra-f29", material: "Fine die-cast aluminium", pre: ["engine_hanger_bolts", "swingarm", "bottom_bridge", "subframe"], explode: { vector: [0, 1, 0], distance: 0 }, notes: "Number confirmed on the 2012 CBR600RA (C-ABS) F-29 page; RR applicability not confirmed. Base part — stays put." }),
  p({ id: "subframe", name: "Seat rail (subframe)", hondaName: "Rail Assy., Seat", subsystem: "frame", assembly: "Frame", group: "FRAME BODY", pn: "50200MFJA50", verified: false, sourceId: "msp-2012ra-f29", material: "Cast aluminium", torque: [std("Seat rail bolts", "M10", 4)], pre: ["tail_cowl", "seat_cowl", "under_seat_muffler", "ecu", "battery", "rear_fender_b"], explode: { vector: [-1, 0.5, 0], distance: 500 }, notes: "From the 2012 CBR600RA F-29 page." }),
  p({ id: "engine_hanger_bolts", name: "Engine hanger through-bolts", hondaName: "Bolt, Special, 12X288", subsystem: "frame", assembly: "Frame", group: "FRAME BODY", pn: "90101MFJD00", verified: false, sourceId: "msp-2012ra-f29", qty: 3, material: "Zinc-plated steel", torque: [std("Engine hanger nuts", "M12", 3)], pre: ["lower_cowl_l", "lower_cowl_r", "middle_cowl_l", "middle_cowl_r"], explode: { vector: [0, 0, 1], distance: 420 }, notes: "12×288 (90101MFJD00) and 12×220 (90103MFJA40) on the 2012 RA page." }),
  p({ id: "top_bridge", name: "Top bridge", subsystem: "frame", assembly: "Steering", group: "HANDLE PIPE & TOP BRIDGE", material: "Forged aluminium", torque: [std("Steering stem nut", "M12"), std("Top pinch bolts", "M8", 2)], pre: ["clip_ons", "steering_damper", "instrument_cluster"], explode: { vector: [-0.4, 1, 0], distance: 260 } }),
  p({ id: "bottom_bridge", name: "Bottom bridge & steering stem", subsystem: "frame", assembly: "Steering", group: "STEERING STEM", material: "Forged aluminium / steel stem", torque: [std("Bottom pinch bolts", "M8", 4)], pre: ["fork_left", "fork_right", "top_bridge", "front_fender"], explode: { vector: [0.3, -1, 0], distance: 200 } }),
  p({ id: "clip_ons", name: "Clip-on handlebars, levers & switches", subsystem: "frame", assembly: "Controls", group: "HANDLE PIPE & TOP BRIDGE", qty: 2, material: "Steel bar, cast Al clamp", torque: [std("Clip-on pinch bolts", "M8", 4)], pre: ["front_master"], explode: { vector: [-0.2, 0.8, 0], distance: 260 } }),
  p({ id: "steering_damper", name: "HESD steering damper", subsystem: "frame", assembly: "Steering", group: "STEERING DAMPER", material: "Aluminium body", pre: ["fuel_tank"], explode: { vector: [-0.3, 1, 0], distance: 360 } }),
  p({ id: "footpegs", name: "Rearsets, footpegs, brake & shift levers", subsystem: "frame", assembly: "Controls", group: "STEP", qty: 2, material: "Forged/cast aluminium", torque: [std("Step holder bolts", "M8", 4)], explode: { vector: [-0.3, -1, 0], distance: 260 }, notes: "Left and right rearsets are one tree entry; they explode downward together." }),
  p({ id: "side_stand", name: "Side stand & switch", hondaName: "Bar Comp., Side Stand", subsystem: "frame", assembly: "Controls", group: "STAND", ref: "3", pn: "50530MFJD00", verified: true, sourceId: "msp-2012-f21", material: "Forged steel", torque: [std("Side stand pivot bolt", "M10")], explode: { vector: [-0.3, -0.2, -1], distance: 280 }, notes: "Bracket 50150MFJD00, switch 35720MFJ305, spring 50540MBB000 (same F-21 page)." }),

  // ======================= BODYWORK =======================================
  p({ id: "upper_cowl", name: "Upper cowl + mirrors", pn: "64211MFJD00ZA", verified: true, sourceId: "rz-2012-upper-cowl", hondaName: "Cowl (Upper) *NHB01*", subsystem: "bodywork", assembly: "Fairing", group: "UPPER COWL", material: "ABS, painted", torque: [std("Mirror nuts", "M6", 4)], pre: ["middle_cowl_l", "middle_cowl_r", "windscreen"], explode: { vector: [1, 0.35, 0], distance: 560 } }),
  p({ id: "windscreen", name: "Windscreen", pn: "64250MFJD00ZA", verified: true, sourceId: "rz-2012-upper-cowl", hondaName: "Windscreen Set (Type1)", subsystem: "bodywork", assembly: "Fairing", group: "UPPER COWL", material: "Polycarbonate (smoke)", torque: [std("Screen screws", "M5", 6)], explode: { vector: [0.6, 1, 0], distance: 540 } }),
  p({ id: "headlight", name: "Headlight unit", subsystem: "electronics", assembly: "Lighting", group: "HEADLIGHT", material: "PC lens, metallised reflector", pre: ["upper_cowl"], explode: { vector: [1, 0, 0], distance: 760 } }),
  p({ id: "middle_cowl_r", name: "Middle cowl (R)", hondaName: "Set, R. Middle Cowl A (Graphite Black)", subsystem: "bodywork", assembly: "Fairing", group: "LOWER COWL (R.)", ref: "4", pn: "64300MFJN50ZA", verified: true, sourceId: "msp-2012-f33", material: "ABS, painted", torque: [std("Cowl screws", "M5", 8)], pre: ["lower_cowl_r"], explode: { vector: [0.1, 0.1, 1], distance: 420 }, notes: "Colour-specific suffix (ZA = Graphite Black NHB01). Victory Red TYPE1 = 64300MFJ870ZA." }),
  p({ id: "middle_cowl_l", name: "Middle cowl (L)", subsystem: "bodywork", assembly: "Fairing", group: "LOWER COWL (L.)", material: "ABS, painted", torque: [std("Cowl screws", "M5", 8)], pre: ["lower_cowl_l"], explode: { vector: [0.1, 0.1, -1], distance: 420 } }),
  p({ id: "lower_cowl_r", name: "Under cowl (R)", hondaName: "Cowl Assy., R. Under (Graphite Black)", subsystem: "bodywork", assembly: "Fairing", group: "LOWER COWL (R.)", ref: "12", pn: "64400MFJA40ZA", verified: true, sourceId: "msp-2012-f33", material: "PP, painted", torque: [std("Under cowl bolts", "M6", 4)], explode: { vector: [0, -0.4, 1], distance: 380 } }),
  p({ id: "lower_cowl_l", name: "Under cowl (L)", subsystem: "bodywork", assembly: "Fairing", group: "LOWER COWL (L.)", material: "PP, painted", torque: [std("Under cowl bolts", "M6", 4)], explode: { vector: [0, -0.4, -1], distance: 380 } }),
  p({ id: "front_fender", name: "Front fender", subsystem: "bodywork", assembly: "Fenders", group: "FRONT FENDER", material: "ABS, painted", torque: [std("Fender bolts", "M6", 4)], explode: { vector: [0.6, 1, 0], distance: 260 } }),
  p({ id: "tank_cover", name: "Tank front cover", subsystem: "bodywork", assembly: "Tank & seat", group: "FUEL TANK", material: "ABS, painted", explode: { vector: [0.4, 1, 0], distance: 520 } }),
  p({ id: "seat", name: "Rider seat", subsystem: "bodywork", assembly: "Tank & seat", group: "SEAT", material: "Vinyl, PU foam, PP base", explode: { vector: [0, 1, 0], distance: 560 } }),
  p({ id: "seat_cowl", name: "Rear seat cowl", hondaName: "Cowl Set, Rear Seat (WL) (Graphite Black)", subsystem: "bodywork", assembly: "Tail", group: "REAR COWL", ref: "4", pn: "77210MFJN50ZA", verified: true, sourceId: "msp-2012-f16", material: "ABS, painted", explode: { vector: [-0.2, 1, 0], distance: 620 } }),
  p({ id: "tail_cowl", name: "Tail (rear) cowl", subsystem: "bodywork", assembly: "Tail", group: "REAR COWL", material: "ABS, painted", torque: [std("Rear cowl bolts", "M6", 6)], pre: ["seat", "seat_cowl", "taillight"], explode: { vector: [-0.4, 1, 0], distance: 520 } }),
  p({ id: "rear_fender_b", name: "Rear fender B / plate hanger", hondaName: "Fender Comp. B, Rear", subsystem: "bodywork", assembly: "Fenders", group: "REAR COWL", ref: "8", pn: "80105MFJD01", verified: true, sourceId: "msp-2012-f16", material: "PP", explode: { vector: [-1, -0.2, 0], distance: 360 } }),
  p({ id: "rear_hugger", name: "Rear mud guard (hugger)", hondaName: "Guard, Mud", subsystem: "bodywork", assembly: "Fenders", group: "REAR COWL", ref: "9", pn: "80110MFJD02", verified: true, sourceId: "msp-2012-f16", material: "PP", explode: { vector: [-0.3, 1, 0.4], distance: 300 } }),

  // ======================= SUSPENSION =====================================
  p({ id: "fork_left", name: "Front fork leg (L) — 41 mm HMAS", pn: "51500MFJ307", verified: true, sourceId: "rz-2012-front-fork", hondaName: "Fork Assy., L. Fr. (COO)", subsystem: "suspension", assembly: "Front fork", group: "FRONT FORK", material: "Gold-anodised Al outer, chromed inner tube", torque: [om("Front axle pinch bolts", 22, "M8")], pre: ["front_wheel", "front_caliper_l", "front_fender"], explode: { vector: [0.25, -0.6, -1], distance: 360 } }),
  p({ id: "fork_right", name: "Front fork leg (R) — 41 mm HMAS", pn: "51400MFJ307", verified: true, sourceId: "rz-2012-front-fork", hondaName: "Fork Assy., R. Fr. (COO)", subsystem: "suspension", assembly: "Front fork", group: "FRONT FORK", material: "Gold-anodised Al outer, chromed inner tube", torque: [om("Front axle pinch bolts", 22, "M8")], pre: ["front_wheel", "front_caliper_r", "front_fender", "front_master"], explode: { vector: [0.25, -0.6, 1], distance: 360 } }),
  p({ id: "rear_shock", name: "Rear shock (Unit Pro-Link HMAS)", hondaName: "Cushion Assy., Rear", subsystem: "suspension", assembly: "Rear suspension", group: "REAR CUSHION", ref: "1", pn: "52400MFJG31", verified: true, sourceId: "msp-2012-f23", material: "Steel spring, Al body", torque: [std("Shock mount nuts", "M10", 2)], pre: ["under_seat_muffler", "exhaust_collector"], explode: { vector: [0, 1, 0.8], distance: 420 } }),
  p({ id: "prolink_linkage", name: "Pro-Link cushion arm & rod", hondaName: "Plate, Cushion Arm", subsystem: "suspension", assembly: "Rear suspension", group: "REAR CUSHION", ref: "2", pn: "52461MFJD00", verified: true, sourceId: "msp-2012-f23", qty: 2, material: "Forged steel", torque: [std("Linkage nuts", "M10", 3)], pre: ["rear_shock"], explode: { vector: [0, -1, 0.6], distance: 300 }, notes: "Connecting rod sub-assy. 52475MFJD00; needle bearings 91071KV3005 / 91072KT7003." }),
  p({ id: "swingarm", name: "Swingarm (gull-arm right)", pn: "52200MFJN60", verified: false, sourceId: "rz-2012abs-swingarm", hondaName: "Swingarm Sub-Assy., Rr.", subsystem: "suspension", assembly: "Rear suspension", group: "SWINGARM", material: "Cast/extruded aluminium", torque: [std("Pivot nut", "M12")], pre: ["rear_wheel", "rear_shock", "prolink_linkage", "chain", "rear_caliper", "rear_hugger", "chain_guard"], explode: { vector: [-1, -0.3, 0], distance: 420 } }),

  // ======================= BRAKES =========================================
  p({ id: "front_disc_l", name: "Front disc (L) Ø310 floating", subsystem: "brakes", assembly: "Front brake", group: "FRONT WHEEL", material: "Stainless rotor, Al carrier, 10 bobbins", torque: [std("Disc bolts", "M8", 5)], pre: ["front_wheel"], explode: { vector: [0, 0, -1], distance: 240 }, notes: "Disc bolt 90106MBB000 listed on F-10 (2012)." }),
  p({ id: "front_disc_r", name: "Front disc (R) Ø310 floating", subsystem: "brakes", assembly: "Front brake", group: "FRONT WHEEL", material: "Stainless rotor, Al carrier, 10 bobbins", torque: [std("Disc bolts", "M8", 5)], pre: ["front_wheel"], explode: { vector: [0, 0, 1], distance: 240 } }),
  p({ id: "front_caliper_l", name: "Front caliper (L) radial 4-pot", pn: "45150MFL881", verified: true, sourceId: "rz-2012-front-caliper", hondaName: "Caliper Sub-Assy., L. Fr. (Tokiko)", subsystem: "brakes", assembly: "Front brake", group: "FRONT BRAKE CALIPER", material: "Aluminium monoblock", torque: [om("Front brake caliper mounting bolts", 45, "M10")], explode: { vector: [-0.3, 0.2, -1], distance: 340 } }),
  p({ id: "front_caliper_r", name: "Front caliper (R) radial 4-pot", pn: "45250MFL881", verified: true, sourceId: "rz-2012-front-caliper", hondaName: "Caliper Sub-Assy., R. Fr. (Tokiko)", subsystem: "brakes", assembly: "Front brake", group: "FRONT BRAKE CALIPER", material: "Aluminium monoblock", torque: [om("Front brake caliper mounting bolts", 45, "M10")], explode: { vector: [-0.3, 0.2, 1], distance: 340 } }),
  p({ id: "front_master", name: "Front master cylinder & hose", subsystem: "brakes", assembly: "Front brake", group: "FRONT BRAKE MASTER CYLINDER", material: "Al body, PP reservoir", explode: { vector: [0.2, 1, 0.4], distance: 300 } }),
  p({ id: "rear_disc", name: "Rear disc Ø220", pn: "43251MEE000", verified: true, sourceId: "suncity-2012-rear-wheel", hondaName: "Disk, Rr. Brake", subsystem: "brakes", assembly: "Rear brake", group: "REAR WHEEL", material: "Stainless steel", torque: [std("Disc bolts", "M8", 5)], pre: ["rear_wheel"], explode: { vector: [0, 0, 1], distance: 260 } }),
  p({ id: "rear_caliper", name: "Rear caliper (single piston)", subsystem: "brakes", assembly: "Rear brake", group: "REAR BRAKE CALIPER", material: "Aluminium", pre: ["rear_axle"], explode: { vector: [-0.3, -0.2, 1], distance: 300 } }),
  p({ id: "rear_master", name: "Rear master cylinder & reservoir", subsystem: "brakes", assembly: "Rear brake", group: "REAR BRAKE MASTER CYLINDER", material: "Aluminium / PP", explode: { vector: [0, -0.2, 1], distance: 260 } }),

  // ======================= WHEELS =========================================
  p({ id: "front_axle", name: "Front axle", hondaName: "Axle, Front Wheel", subsystem: "wheels", assembly: "Front wheel", group: "FRONT WHEEL", pn: "44301MFJD00", verified: true, sourceId: "msp-2012-f10", material: "Steel", torque: [om("Front wheel axle bolt", 59), om("Front wheel axle pinch bolts", 22, "M8")], pre: ["front_caliper_l", "front_caliper_r"], explode: { vector: [0, 0, 1], distance: 380 }, notes: "Axle bolt 90305ML7000; side collar 44311MFJD00; distance collar 44620MFJD00." }),
  p({ id: "front_wheel", name: "Front wheel 17 × 3.50", subsystem: "wheels", assembly: "Front wheel", group: "FRONT WHEEL", material: "Cast aluminium, painted", pre: ["front_axle"], explode: { vector: [1, -0.3, 0], distance: 380 }, notes: "Bearings 91054MN8741 ×2, oil seal 91257230003 (F-10, 2012)." }),
  p({ id: "front_tyre", name: "Front tyre 120/70ZR-17", hondaName: "Tire, Front (Dunlop)", subsystem: "wheels", assembly: "Front wheel", group: "FRONT WHEEL", pn: "44711MFL003", verified: true, sourceId: "msp-2012-f10", material: "Rubber compound, radial", pre: ["front_wheel"], explode: { vector: [1, 0, 0], distance: 520 }, notes: "Dunlop 120/70ZR17 M/C 58W; alt 44711MFL004." }),
  p({ id: "rear_axle", name: "Rear axle", pn: "42301MEED00", verified: true, sourceId: "suncity-2012-rear-wheel", hondaName: "Axle, Rear Wheel", subsystem: "wheels", assembly: "Rear wheel", group: "REAR WHEEL", material: "Steel", torque: [om("Rear wheel axle nut", 113)], explode: { vector: [0, 0, 1], distance: 420 } }),
  p({ id: "rear_wheel", name: "Rear wheel 17 × 5.50", pn: "42650MFJ660", verified: true, sourceId: "suncity-2012-rear-wheel", hondaName: "Wheel Sub Assy., Rr.", subsystem: "wheels", assembly: "Rear wheel", group: "REAR WHEEL", material: "Cast aluminium, painted", pre: ["rear_axle", "rear_caliper", "rear_hugger"], explode: { vector: [-1, -0.2, 0], distance: 420 } }),
  p({ id: "rear_tyre", name: "Rear tyre 180/55ZR-17", pn: "42711MFJD02", verified: true, sourceId: "suncity-2012-rear-wheel", hondaName: "Tire, Rr. (Dunlop) 180/55ZR17 73W", subsystem: "wheels", assembly: "Rear wheel", group: "REAR WHEEL", material: "Rubber compound, radial", pre: ["rear_wheel"], explode: { vector: [-1, 0, 0], distance: 560 } }),

  // ======================= DRIVETRAIN =====================================
  p({ id: "front_sprocket", name: "Drive sprocket 16T (#525)", pn: "23801MEED00", verified: true, sourceId: "msp-2012-e15", hondaName: "Sprocket Comp., Drive (16T)", subsystem: "drivetrain", assembly: "Final drive", group: "TRANSMISSION", material: "Steel", pre: ["chain_guard", "chain"], explode: { vector: [0, 0, -1], distance: 320 }, notes: "16T confirmed by the E-15 listing; matches final reduction 2.562 (41 ÷ 16)." }),
  p({ id: "rear_sprocket", name: "Driven sprocket 41T (#525)", pn: "41201MFJD00", verified: true, sourceId: "suncity-2012-rear-wheel", hondaName: "Sprocket, Final Driven (41T)", subsystem: "drivetrain", assembly: "Final drive", group: "REAR WHEEL", material: "Aluminium / steel", torque: [std("Sprocket nuts", "M10", 5)], pre: ["chain", "rear_wheel"], explode: { vector: [0, 0, -1], distance: 320 } }),
  p({ id: "chain", name: "Drive chain #525 O-ring", pn: "40540MFJD02", verified: false, sourceId: "rz-2012abs-swingarm", hondaName: "Chain (RK 525ROZ6-120LJFZ)", subsystem: "drivetrain", assembly: "Final drive", group: "REAR WHEEL", material: "Steel, O-ring sealed", pre: ["chain_guard"], explode: { vector: [0, -0.3, -1], distance: 220 }, notes: "120-link RK / DID 525 chain listed on the 2012 C-ABS swingarm page (non-ABS not confirmed). Chain slack 30–40 mm (owner's manual)." }),
  p({ id: "chain_guard", name: "Chain guard & sprocket cover", subsystem: "drivetrain", assembly: "Final drive", group: "SWINGARM", material: "PP / Al", explode: { vector: [0, 0.3, -1], distance: 280 } }),

  // ======================= ELECTRONICS ====================================
  p({ id: "ecu", name: "PGM-FI unit (ECU)", hondaName: "PGM-FI Unit", subsystem: "electronics", assembly: "Control", group: "WIRE HARNESS", ref: "15", pn: "38770MFJD42", verified: true, sourceId: "msp-2012-f28", material: "Al housing", pre: ["seat"], explode: { vector: [0, 1, 0], distance: 520 } }),
  p({ id: "battery", name: "Battery YTZ10S", subsystem: "electronics", assembly: "Charging", group: "BATTERY", material: "AGM, PP case", pre: ["seat"], explode: { vector: [0, 1, 0.3], distance: 480 }, notes: "Battery type YTZ10S (12 V 8.6 Ah) from the owner's manual; Honda PN not retrieved." }),
  p({ id: "wire_harness", name: "Main wire harness", hondaName: "Harness, Wire", subsystem: "electronics", assembly: "Control", group: "WIRE HARNESS", ref: "3", pn: "32100MFJD40", verified: true, sourceId: "msp-2012-f28", material: "PVC loom", pre: ["fuel_tank", "seat", "ecu"], explode: { vector: [0, 1, 0], distance: 380 } }),
  p({ id: "instrument_cluster", name: "Meter (instrument cluster)", pn: "37100MFJ305", verified: true, sourceId: "rz-2012-meter", hondaName: "Meter Assy., Combination (COO)", subsystem: "electronics", assembly: "Control", group: "METER (MPH)", material: "PC housing, LCD", pre: ["upper_cowl"], explode: { vector: [0.5, 1, 0], distance: 360 } }),
  p({ id: "horn", name: "Horn", hondaName: "Horn Comp. (High)", subsystem: "electronics", assembly: "Lighting", group: "WIRE HARNESS", ref: "10", pn: "38110MEE013", verified: true, sourceId: "msp-2012-f28", material: "Steel / PP", pre: ["middle_cowl_l"], explode: { vector: [0.6, 0, -1], distance: 300 } }),
  p({ id: "taillight", name: "LED taillight & rear winkers", subsystem: "electronics", assembly: "Lighting", group: "TAILLIGHT", material: "PC lens, LED", explode: { vector: [-1, 0.2, 0], distance: 340 } }),

  // ======================= EXHAUST ========================================
  p({ id: "exhaust_headers", name: "Exhaust headers (4-into-2)", subsystem: "exhaust", assembly: "Exhaust", group: "EXHAUST MUFFLER", qty: 4, material: "Stainless steel", torque: [std("Header joint nuts", "M8", 8)], pre: ["lower_cowl_l", "lower_cowl_r", "radiator", "exhaust_collector"], explode: { vector: [0.6, -1, 0], distance: 320 } }),
  p({ id: "exhaust_collector", name: "Collector, cat & link pipe (2-into-1)", pn: "18150MFJA41", verified: true, sourceId: "rz-2012-muffler", hondaName: "Pipe, Ex.", subsystem: "exhaust", assembly: "Exhaust", group: "EXHAUST MUFFLER", material: "Stainless steel", torque: [std("Joint clamp bolts", "M8", 2)], pre: ["lower_cowl_l", "lower_cowl_r", "under_seat_muffler", "exhaust_servo"], explode: { vector: [0, -1, 0.5], distance: 380 } }),
  p({ id: "exhaust_servo", name: "Exhaust valve servo (SERVO MOTOR)", subsystem: "exhaust", assembly: "Exhaust", group: "SERVO MOTOR", material: "PP housing", pre: ["seat"], explode: { vector: [0, 0.5, 1], distance: 300 } }),
  p({ id: "under_seat_muffler", name: "Under-seat muffler", pn: "18305MFJ305", verified: true, sourceId: "rz-2012-muffler", hondaName: "Muffler, Ex. (COO)", subsystem: "exhaust", assembly: "Exhaust", group: "EXHAUST MUFFLER", material: "Stainless steel", torque: [std("Muffler mount bolts", "M8", 2)], pre: ["tail_cowl", "heat_shield"], explode: { vector: [-1, 0.6, 0], distance: 460 } }),
  p({ id: "heat_shield", name: "Muffler heat guard", pn: "18350MFJ305", verified: true, sourceId: "rz-2012-muffler", hondaName: "Protector, Muffler (COO)", subsystem: "exhaust", assembly: "Exhaust", group: "EXHAUST MUFFLER", material: "PP / stainless", pre: ["tail_cowl"], explode: { vector: [-0.2, 0.2, 1], distance: 280 } }),
];

export const PART_INDEX: Record<string, PartDef> = Object.fromEntries(PARTS.map((x) => [x.id, x]));
