/**
 * Master coordinate frame for the PC40 at 1 unit = 1 mm.
 *
 *   +X  forward (towards the headlight)
 *   +Y  up      (ground contact patches at y = 0)
 *   +Z  right-hand side of the bike (rider's right)
 *   x = 0 is the wheelbase mid-point (bike centred longitudinally).
 *
 * Values marked [SPEC] are derived from PC40_SPECS (sourced). Values marked
 * [EST] are engineering estimates used to place hardware until a measured
 * value (service-manual drawing, 3D scan) replaces them — see CLAUDE.md.
 */
import { PC40_SPECS } from "@/data/cbr600rr/specs";

const deg = Math.PI / 180;
const S = PC40_SPECS;

// --- Wheels & tyres [SPEC sizes → radii] -----------------------------------
const RIM_DIA = 17 * 25.4; // 431.8 mm bead seat diameter
export const FRONT_TYRE = { width: 120, aspect: 0.7, rimR: RIM_DIA / 2, rimWidth: 3.5 * 25.4 };
export const REAR_TYRE = { width: 180, aspect: 0.55, rimR: RIM_DIA / 2, rimWidth: 5.5 * 25.4 };
export const FRONT_R = FRONT_TYRE.rimR + FRONT_TYRE.width * FRONT_TYRE.aspect; // ≈ 299.9
export const REAR_R = REAR_TYRE.rimR + REAR_TYRE.width * REAR_TYRE.aspect; // ≈ 314.9

export const WHEELBASE = S.chassis.wheelbaseMm; // [SPEC] 1375
export const FRONT_AXLE: [number, number, number] = [WHEELBASE / 2, FRONT_R, 0];
export const REAR_AXLE: [number, number, number] = [-WHEELBASE / 2, REAR_R, 0];

// --- Steering geometry [SPEC rake + trail] ---------------------------------
export const RAKE = S.chassis.rakeDeg * deg;
export const TRAIL = S.chassis.trailMm;
/** Where the steering axis meets the ground. */
export const STEER_GROUND_X = FRONT_AXLE[0] + TRAIL;
/** Unit vector up the steering axis (tilted rearwards). */
export const STEER_U: [number, number] = [-Math.sin(RAKE), Math.cos(RAKE)];
/** Unit normal pointing forward from the steering axis. */
export const STEER_N: [number, number] = [Math.cos(RAKE), Math.sin(RAKE)];
/** Fork offset solved from rake, trail and tyre radius (≈ 30 mm). */
export const FORK_OFFSET = FRONT_R * Math.sin(RAKE) - TRAIL * Math.cos(RAKE);
/** Distance along the fork axis from the ground plane reference to the axle. */
export const AXLE_S = (FRONT_R - FORK_OFFSET * Math.sin(RAKE)) / Math.cos(RAKE);

/** Point on the steering axis at axial distance s from the ground point. */
export function steerPoint(s: number): [number, number] {
  return [STEER_GROUND_X + s * STEER_U[0], s * STEER_U[1]];
}
/** Point on a fork-leg axis (offset forward of the steering axis). */
export function forkPoint(s: number): [number, number] {
  const [x, y] = steerPoint(s);
  return [x + FORK_OFFSET * STEER_N[0], y + FORK_OFFSET * STEER_N[1]];
}

export const FORK = {
  halfSpacing: 105, // [EST] fork centre to centre ≈ 210 mm
  tubeR: S.suspension.forkTubeMm / 2, // [SPEC] 41 mm inner tube
  outerR: 27, // [EST] outer (upper) tube radius
  innerFrom: AXLE_S - 35,
  innerTo: AXLE_S + 360,
  outerFrom: AXLE_S + 230,
  outerTo: AXLE_S + 705,
  bottomBridgeS: AXLE_S + 505,
  topBridgeS: AXLE_S + 680,
};
export const HEAD_PIPE = { from: FORK.bottomBridgeS + 22, to: FORK.topBridgeS - 18, r: 32 };

// --- Engine [EST placement; SPEC bore/stroke] -------------------------------
export const BORE = S.engine.boreMm;
export const STROKE = S.engine.strokeMm;
export const CRANK: [number, number, number] = [105, 355, 0]; // [EST]
export const CYL_TILT = 32 * deg; // [EST] forward cylinder inclination
export const CYL_AXIS: [number, number] = [Math.sin(CYL_TILT), Math.cos(CYL_TILT)];
export const CYL_PITCH = 73; // [EST] bore centre spacing
export const CYL_Z = [-1.5, -0.5, 0.5, 1.5].map((k) => k * CYL_PITCH);
export const CONROD_LEN = 96; // [EST] centre-to-centre
export const PISTON_COMP_H = 21; // [EST] pin to crown
export const DECK_S = STROKE / 2 + CONROD_LEN + PISTON_COMP_H + 1.2; // cylinder deck along axis
export const HEAD_TOP_S = DECK_S + 98;
export const CAM_S = DECK_S + 80;
export const CAM_SPREAD = 46; // [EST] inlet/exhaust cam centre spacing
/** Crank phase per cylinder (180° flat-plane: 1&4 TDC, 2&3 BDC). */
export const CRANK_PHASE = [0, Math.PI, Math.PI, 0];

/** World point on a cylinder axis at distance s from the crank centre. */
export function cylPoint(s: number, z = 0): [number, number, number] {
  return [CRANK[0] + CYL_AXIS[0] * s, CRANK[1] + CYL_AXIS[1] * s, z];
}

export const MAINSHAFT: [number, number, number] = [-28, 412, 0]; // [EST]
export const COUNTERSHAFT: [number, number, number] = [-92, 352, 0]; // [EST]
export const CHAIN_Z = -104; // [EST] chain line (left side)

// --- Chassis --------------------------------------------------------------
export const SWINGARM_PIVOT: [number, number, number] = [-132, 402, 0]; // [EST]
export const SEAT_H = S.chassis.seatHeightMm; // [SPEC] 820
export const GROUND_CLEARANCE = S.chassis.groundClearanceMm; // [SPEC] 135
export const OVERALL = {
  length: S.chassis.lengthMm,
  width: S.chassis.widthMm,
  height: S.chassis.heightMm,
};

// --- Drivetrain [SPEC final ratio 2.562 → 16T / 41T] -----------------------
export const FRONT_SPROCKET_T = 16;
export const REAR_SPROCKET_T = 41;
export const CHAIN_PITCH = 15.875; // #525 = 5/8" pitch
export function sprocketPitchR(teeth: number) {
  return CHAIN_PITCH / (2 * Math.sin(Math.PI / teeth));
}

// --- Brakes [SPEC] ----------------------------------------------------------
export const FRONT_DISC = { r: S.brakes.frontDiscMm / 2, t: S.brakes.frontDiscThkMm, z: 92 };
export const REAR_DISC = { r: S.brakes.rearDiscMm / 2, t: S.brakes.rearDiscThkMm, z: 88 };
