export type AssemblyId =
  | 'dial'
  | 'orrery'
  | 'movement'
  | 'escapement'
  | 'lunar'
  | 'calendar'
  | 'enclosure';

export type MaterialKind =
  | 'champagne-brass'
  | 'hardened-steel'
  | 'brushed-rhodium'
  | 'blued-steel'
  | 'synthetic-ruby'
  | 'ivory-enamel'
  | 'midnight-enamel'
  | 'anodized-black'
  | 'optical-glass'
  | 'polished-brass'
  | 'darkened-steel';

export type CouplingType =
  | 'root'
  | 'external-mesh'
  | 'internal-mesh'
  | 'coaxial'
  | 'bevel-90'
  | 'belt-virtual';

export type GearAxis = 'z' | 'y' | 'x';

export interface EducationContent {
  discover: string;
  understand: string;
  investigate: string;
}

export interface GearNodeSpec {
  id: string;
  code: string;
  name: string;
  assembly: AssemblyId;
  material: MaterialKind;
  teeth: number;
  module: number; // meters
  thickness: number; // meters
  spokes: number; // 0 for solid/pinion, 4-6 for crossed wheels
  axis: GearAxis;
  planeOffset: number; // z (for axis 'z') or y (for axis 'y') in local instrument meters
  parentId: string | null;
  coupling: CouplingType;
  /** Polar placement angle (radians) from parent center in XY (for z-axis) or XZ (for y-axis) */
  placementAngle?: number;
  /** Explicit center override only for root or bevel transfer nodes */
  explicitCenter?: [number, number, number];
  /** Optional custom transmission ratio override for bevel or virtual linkage (rare) */
  customRatio?: number;
  /** Sign override for bevel coupling */
  bevelDirection?: 1 | -1;
  /** Exploded-view displacement vector [dx, dy, dz] in meters */
  explodeOffset: [number, number, number];
  /** Stage index 1..9 in the 8-second choreographed disassembly */
  explodeStage: number;
  purpose: string;
  education: EducationContent;
  isEscapeWheel?: boolean;
  isRatchet?: boolean;
  isBarrel?: boolean;
}

export interface ResolvedGearNode extends GearNodeSpec {
  center: [number, number, number];
  pitchDiameter: number;
  pitchRadius: number;
  addendumRadius: number;
  dedendumRadius: number;
  /** Angular velocity multiplier relative to seconds shaft (1.0 = 1 rev / 60s clockwise) */
  speedMultiplierRelativeToSeconds: number;
  /** Exact RPM at 1x real-time (negative = clockwise when viewed from +axis) */
  rpm: number;
  /** Exact revolutions per solar day (86400s) */
  revsPerDay: number;
  /** Initial phase offset (radians) ensuring tooth-in-valley mesh alignment */
  phaseOffset: number;
  /** Current angle (radians) at the latest evaluated simulation time */
  angle: number;
  /** Effective teeth (can be modified in Watchmaker mode) */
  effectiveTeeth: number;
}

export interface MeshCheckResult {
  parentId: string;
  childId: string;
  coupling: CouplingType;
  expectedCenterDistance: number;
  actualCenterDistance: number;
  distanceErrorMm: number;
  moduleMatch: boolean;
  ratio: number;
  directionCorrect: boolean;
  interferenceDetected: boolean;
  passed: boolean;
  note: string;
}

export interface TrainIntegrityReport {
  timestamp: number;
  totalNodes: number;
  connectedNodes: number;
  disconnectedNodeIds: string[];
  meshChecks: MeshCheckResult[];
  secondHandRpm: number;
  minuteHandRpm: number;
  hourHandRpm: number;
  twentyFourHourRpm: number;
  lunarSynodicDays: number;
  siderealRatio: number;
  allPassed: boolean;
  warnings: string[];
}
