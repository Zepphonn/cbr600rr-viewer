/**
 * Maps PartDef.builder keys → geometry builders. Builders return a fresh
 * THREE.Object3D in bike space (mm). Callers own disposal (util.disposeObject).
 */
import type * as THREE from "three";
import * as E from "./engine";
import * as C from "./chassis";
import * as R from "./running-gear";
import * as B from "./body";
import * as X from "./electrics-exhaust";

export const CAD_BUILDERS: Record<string, () => THREE.Object3D> = {
  // engine
  valve_cover: E.buildValveCover,
  camshafts: E.buildCamshafts,
  valve_train: E.buildValveTrain,
  cylinder_head: E.buildCylinderHead,
  spark_plugs: E.buildSparkPlugs,
  upper_crankcase: E.buildUpperCrankcase,
  pistons: E.buildPistons,
  conrods: E.buildConrods,
  crankshaft: E.buildCrankshaft,
  lower_crankcase: E.buildLowerCrankcase,
  oil_pan: E.buildOilPan,
  oil_pump: E.buildOilPump,
  water_pump: E.buildWaterPump,
  right_crankcase_cover: E.buildRightCrankcaseCover,
  clutch_pack: E.buildClutchPack,
  generator_cover: E.buildGeneratorCover,
  generator: E.buildGenerator,
  starter_motor: E.buildStarterMotor,
  mainshaft: E.buildMainshaft,
  countershaft: E.buildCountershaft,
  shift_drum: E.buildShiftDrum,
  // intake & cooling
  fuel_tank: B.buildFuelTank,
  airbox: B.buildAirbox,
  throttle_bodies: B.buildThrottleBodies,
  radiator: B.buildRadiator,
  cooling_fan: B.buildCoolingFan,
  radiator_hoses: B.buildRadiatorHoses,
  reserve_tank: B.buildReserveTank,
  // frame
  main_frame: C.buildMainFrame,
  subframe: C.buildSubframe,
  engine_hanger_bolts: C.buildEngineHangerBolts,
  top_bridge: C.buildTopBridge,
  bottom_bridge: C.buildBottomBridge,
  clip_ons: C.buildClipOns,
  steering_damper: C.buildSteeringDamper,
  footpegs: C.buildFootpegs,
  side_stand: C.buildSideStand,
  // bodywork
  upper_cowl: B.buildUpperCowl,
  windscreen: B.buildWindscreen,
  headlight: B.buildHeadlight,
  middle_cowl_r: B.buildMiddleCowlR,
  middle_cowl_l: B.buildMiddleCowlL,
  lower_cowl_r: B.buildLowerCowlR,
  lower_cowl_l: B.buildLowerCowlL,
  front_fender: B.buildFrontFender,
  tank_cover: B.buildTankCover,
  seat: B.buildSeat,
  tail_cowl: B.buildTailCowl,
  seat_cowl: B.buildSeatCowl,
  rear_fender_b: B.buildRearFenderB,
  rear_hugger: B.buildRearHugger,
  // suspension
  fork_left: () => C.buildForkLeg(-1),
  fork_right: () => C.buildForkLeg(1),
  rear_shock: C.buildRearShock,
  prolink_linkage: C.buildProLinkLinkage,
  swingarm: C.buildSwingarm,
  // brakes
  front_disc_l: R.buildFrontDiscL,
  front_disc_r: R.buildFrontDiscR,
  front_caliper_l: R.buildFrontCaliperL,
  front_caliper_r: R.buildFrontCaliperR,
  front_master: R.buildFrontMaster,
  rear_disc: R.buildRearDisc,
  rear_caliper: R.buildRearCaliper,
  rear_master: R.buildRearMaster,
  // wheels & drivetrain
  front_wheel: R.buildFrontWheel,
  front_tyre: R.buildFrontTyre,
  front_axle: R.buildFrontAxle,
  rear_wheel: R.buildRearWheel,
  rear_tyre: R.buildRearTyre,
  rear_axle: R.buildRearAxle,
  front_sprocket: R.buildFrontSprocket,
  rear_sprocket: R.buildRearSprocket,
  chain: R.buildChain,
  chain_guard: R.buildChainGuard,
  // electronics
  ecu: X.buildEcu,
  battery: X.buildBattery,
  wire_harness: X.buildWireHarness,
  ignition_coils: B.buildIgnitionCoils,
  instrument_cluster: X.buildInstrumentCluster,
  horn: X.buildHorn,
  taillight: X.buildTaillight,
  // exhaust
  exhaust_headers: X.buildExhaustHeaders,
  exhaust_collector: X.buildExhaustCollector,
  exhaust_servo: X.buildExhaustServo,
  under_seat_muffler: X.buildUnderSeatMuffler,
  heat_shield: X.buildHeatShield,
};

export function buildPart(builder: string): THREE.Object3D | null {
  const fn = CAD_BUILDERS[builder];
  return fn ? fn() : null;
}
