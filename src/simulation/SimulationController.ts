import { GearTrain } from '../mechanics/GearTrain.ts';
import { Pendulum, PendulumState } from '../mechanics/Pendulum.ts';
import { evaluateEscapement, EscapementState } from '../mechanics/Escapement.ts';
import { evaluatePerpetualCalendar, PerpetualCalendarState } from '../mechanics/Calendar.ts';
import { PowerReserve, PowerReserveState } from '../mechanics/PowerReserve.ts';
import { computeLunarComparison, LunarMechanicalComparison, LunarPresetId } from '../mechanics/LunarDrive.ts';
import {
  AstronomyCalculator,
  AstronomicalSnapshot,
  GeoLocation,
  PLANET_CATALOG,
  PlanetKey,
  PRESET_LOCATIONS
} from '../astronomy/AstronomyEngine.ts';

export type OperatingMode =
  | 'live'
  | 'explore'
  | 'explode'
  | 'timemachine'
  | 'xray'
  | 'astronomy'
  | 'watchmaker'
  | 'gallery';

export type CalculationMode = 'precision' | 'mechanical';

export type SignatureDemoId =
  | 'none'
  | 'one-second'
  | 'human-lifetime'
  | 'accumulated-error'
  | 'clock-stops'
  | 'reverse-universe';

export interface TimeSpeedPreset {
  id: string;
  label: string;
  shortLabel: string;
  multiplier: number;
}

export const TIME_SPEED_PRESETS: TimeSpeedPreset[] = [
  { id: '1x', label: 'Real time', shortLabel: '1×', multiplier: 1 },
  { id: '60x', label: '1 min / sec', shortLabel: '60×', multiplier: 60 },
  { id: '3600x', label: '1 hour / sec', shortLabel: '3.6k×', multiplier: 3600 },
  { id: '86400x', label: '1 day / sec', shortLabel: '86.4k×', multiplier: 86400 },
  { id: 'month', label: '1 month / sec', shortLabel: '2.63M×', multiplier: 2_629_746 },
  { id: 'year', label: '1 year / sec', shortLabel: '31.56M×', multiplier: 31_556_952 },
  { id: 'century', label: '1 century / sec', shortLabel: '3.16B×', multiplier: 3_155_695_200 }
];

export interface PlanetaryDriftReport {
  planet: PlanetKey;
  mechanicalLonDeg: number;
  astronomicalLonDeg: number;
  errorDeg: number;
  mechanicalPeriodDays: number;
  astronomicalPeriodDays: number;
}

export interface SimulationFrame {
  /** Simulated astronomical/universe UTC milliseconds */
  universeUtcMs: number;
  /** Mechanical clock UTC milliseconds (may diverge when stopped, out of calibration, or in Mechanical Mode) */
  mechanicalUtcMs: number;
  /** Effective speed multiplier (can be negative in reverse) */
  speedMultiplier: number;
  paused: boolean;
  operatingMode: OperatingMode;
  calculationMode: CalculationMode;
  activeDemo: SignatureDemoId;
  /** Exploded separation 0..1 */
  explodeFactor: number;
  /** X-ray enclosure transparency 0..1 */
  xrayFactor: number;
  /** Astronomical expanded view blend 0..1 */
  astronomyBlend: number;
  /** Active timezone offset minutes (JS getTimezoneOffset convention: UTC - local) */
  timezoneOffsetMinutes: number;
  location: GeoLocation;
  pendulum: PendulumState;
  escapement: EscapementState;
  calendar: PerpetualCalendarState;
  powerReserve: PowerReserveState;
  astronomy: AstronomicalSnapshot;
  lunarComparison: LunarMechanicalComparison;
  /** Mechanical vs Astronomical longitude discrepancy for all 8 planets */
  planetaryDrifts: Record<PlanetKey, PlanetaryDriftReport>;
  /** Local hands in radians (clockwise = negative around +Z, 0 = 12 o'clock) */
  hands: {
    secondAngleRad: number;
    minuteAngleRad: number;
    hourAngleRad: number;
    hour24AngleRad: number;
    utc24AngleRad: number;
    siderealAngleRad: number;
    solarZodiacAngleRad: number;
    equationOfTimeAngleRad: number;
  };
  /** True when time is running in reverse (triggers ratchet/calendar simulation notice) */
  isReversing: boolean;
  /** True when speed > 60x and anti-aliasing motion averaging is active */
  highSpeedAveraging: boolean;
  /** True on frames where a discrete tick/tock beat just occurred */
  beatTriggered: boolean;
  /** True when midnight calendar transition just crossed */
  midnightTriggered: boolean;
}

const J2000_UTC_MS = Date.UTC(2000, 0, 1, 12, 0, 0);
const TWO_PI = Math.PI * 2;
const MIN_YEAR = -8000;
const MAX_YEAR = 12000;
const MIN_UTC_MS = Date.UTC(2000, 0, 1) + (MIN_YEAR - 2000) * 365.2425 * 86_400_000;
const MAX_UTC_MS = Date.UTC(2000, 0, 1) + (MAX_YEAR - 2000) * 365.2425 * 86_400_000;

function normDeg(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

function signedDegDiff(a: number, b: number): number {
  let d = normDeg(a) - normDeg(b);
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  return d;
}

export class SimulationController {
  public readonly gearTrain: GearTrain;
  public readonly pendulum: Pendulum;
  public readonly powerReserve: PowerReserve;
  public readonly astronomyCalc: AstronomyCalculator;

  private universeUtcMs: number;
  private mechanicalUtcMs: number;
  private lockedToWallClock: boolean;
  private calibrationEpochMs: number = J2000_UTC_MS;
  private speedMultiplier = 1;
  private paused = false;
  private operatingMode: OperatingMode = 'live';
  private calculationMode: CalculationMode = 'precision';
  private activeDemo: SignatureDemoId = 'none';
  private location: GeoLocation = PRESET_LOCATIONS[0]; // Geneva default
  private timezoneOffsetMinutes: number;

  public explodeFactor = 0;
  public xrayFactor = 0;
  public astronomyBlend = 0;

  private lastBeatIndex = Number.NaN;
  private lastDayIndex = Number.NaN;
  private reverseAccelTimer = 0;

  constructor(initialUtcMs?: number) {
    this.gearTrain = new GearTrain('precision-1039y');
    this.pendulum = new Pendulum();
    this.powerReserve = new PowerReserve();
    this.astronomyCalc = new AstronomyCalculator();
    const t = initialUtcMs ?? Date.now();
    this.lockedToWallClock = initialUtcMs === undefined;
    this.universeUtcMs = t;
    this.mechanicalUtcMs = t;
    this.timezoneOffsetMinutes = new Date(t).getTimezoneOffset();
  }

  public getOperatingMode(): OperatingMode {
    return this.operatingMode;
  }

  public setOperatingMode(mode: OperatingMode): void {
    this.operatingMode = mode;
    if (mode === 'live') {
      this.activeDemo = 'none';
      this.speedMultiplier = 1;
      this.paused = false;
      this.syncToRealTime();
    }
  }

  public getCalculationMode(): CalculationMode {
    return this.calculationMode;
  }

  public setCalculationMode(mode: CalculationMode): void {
    this.calculationMode = mode;
  }

  public getActiveDemo(): SignatureDemoId {
    return this.activeDemo;
  }

  public startDemo(demo: SignatureDemoId): void {
    this.activeDemo = demo;
    this.powerReserve.stopRundownDemo();
    this.reverseAccelTimer = 0;

    if (demo === 'none') {
      this.speedMultiplier = 1;
      this.paused = false;
      this.pendulum.setRunning(true);
      return;
    }

    if (demo === 'one-second') {
      this.paused = false;
      this.speedMultiplier = 0.04; // 25x slow-motion to inspect every lock, impulse, and drop
      this.pendulum.setRunning(true);
      this.powerReserve.fullWind();
    } else if (demo === 'accumulated-error') {
      this.calculationMode = 'mechanical';
      this.paused = false;
      this.speedMultiplier = 31_556_952 * 4; // 4 years/sec
    } else if (demo === 'clock-stops') {
      this.calculationMode = 'mechanical';
      this.paused = false;
      this.speedMultiplier = 1;
      this.pendulum.setRunning(true);
      this.powerReserve.startRundownDemo();
    } else if (demo === 'reverse-universe') {
      this.paused = false;
      this.speedMultiplier = -3600;
      this.reverseAccelTimer = 0;
    }
  }

  public jumpAccumulatedErrorYears(years: number): void {
    this.activeDemo = 'accumulated-error';
    this.calculationMode = 'mechanical';
    const targetMs = Date.now() + years * 365.2425 * 86_400_000;
    this.setUtcMs(targetMs);
    this.speedMultiplier = 1;
    this.paused = false;
  }

  public getLocation(): GeoLocation {
    return this.location;
  }

  public setLocation(loc: GeoLocation): void {
    this.location = loc;
  }

  public setTimezoneOffsetMinutes(offsetMin: number): void {
    this.timezoneOffsetMinutes = offsetMin;
  }

  public getSpeedMultiplier(): number {
    return this.speedMultiplier;
  }

  public setSpeedMultiplier(mult: number): void {
    this.speedMultiplier = mult;
  }

  public isPaused(): boolean {
    return this.paused;
  }

  public setPaused(p: boolean): void {
    this.paused = p;
  }

  public togglePause(): boolean {
    this.paused = !this.paused;
    return this.paused;
  }

  public setUtcMs(utcMs: number): void {
    const clamped = Math.max(MIN_UTC_MS, Math.min(MAX_UTC_MS, utcMs));
    this.lockedToWallClock = false;
    this.universeUtcMs = clamped;
    this.mechanicalUtcMs = clamped;
  }

  public stepTimeSeconds(deltaSeconds: number): void {
    this.setUtcMs(this.universeUtcMs + deltaSeconds * 1000);
  }

  public syncToRealTime(): void {
    const now = Date.now();
    this.lockedToWallClock = true;
    this.universeUtcMs = now;
    this.mechanicalUtcMs = now;
    this.speedMultiplier = 1;
    this.paused = false;
    this.powerReserve.fullWind();
    this.pendulum.reset();
    this.activeDemo = 'none';
  }

  public setLunarPreset(preset: LunarPresetId): void {
    this.gearTrain.setLunarPreset(preset);
  }

  public windClock(amount = 0.2): number {
    const added = this.powerReserve.wind(amount);
    if (this.powerReserve.getFraction() > 0.05 && !this.pendulum.isRunning()) {
      this.pendulum.setRunning(true);
    }
    return added;
  }

  public resetWatchmaker(): void {
    this.gearTrain.clearOverrides();
    this.pendulum.reset();
    this.powerReserve.fullWind();
    this.syncToRealTime();
  }

  /**
   * Advances simulation by `deltaRealSeconds` and returns a complete, mathematically consistent frame.
   */
  public step(deltaRealSeconds: number): SimulationFrame {
    const dt = Math.min(0.1, Math.max(0, deltaRealSeconds));

    // Accelerating reverse universe demonstration
    if (this.activeDemo === 'reverse-universe' && !this.paused) {
      this.reverseAccelTimer += dt;
      const expScale = Math.min(8.2, 3.2 + this.reverseAccelTimer * 0.42);
      this.speedMultiplier = -Math.pow(10, expScale);
    }

    const allowDrain =
      this.activeDemo === 'clock-stops' ||
      (this.operatingMode === 'watchmaker' && this.calculationMode === 'mechanical');
    const powerState = this.powerReserve.step(dt, this.calculationMode === 'mechanical', allowDrain);

    const mechanicalActive = this.pendulum.isRunning() && !powerState.isDepleted;

    if (!this.paused) {
      if (
        this.lockedToWallClock &&
        this.operatingMode === 'live' &&
        this.activeDemo === 'none' &&
        this.speedMultiplier === 1 &&
        mechanicalActive
      ) {
        // Keep tight wall-clock lock in LIVE mode (no drift!)
        const now = Date.now();
        this.universeUtcMs = now;
        if (Math.abs(this.pendulum.getRateMultiplier() - 1) < 1e-6 && this.gearTrain.getToothOverrides().size === 0) {
          this.mechanicalUtcMs = now;
        } else {
          this.mechanicalUtcMs += dt * 1000 * this.pendulum.getRateMultiplier();
        }
      } else {
        this.lockedToWallClock = false;
        const deltaUniverseMs = dt * 1000 * this.speedMultiplier;
        this.universeUtcMs = Math.max(MIN_UTC_MS, Math.min(MAX_UTC_MS, this.universeUtcMs + deltaUniverseMs));

        if (mechanicalActive) {
          const rateFactor = this.pendulum.getRateMultiplier();
          this.mechanicalUtcMs = Math.max(
            MIN_UTC_MS,
            Math.min(MAX_UTC_MS, this.mechanicalUtcMs + deltaUniverseMs * rateFactor)
          );
        }
      }
    }

    const activeDisplayUtcMs =
      this.calculationMode === 'mechanical' && !mechanicalActive
        ? this.mechanicalUtcMs
        : this.universeUtcMs;

    // Mechanical seconds since J2000 for closed-form GearTrain evaluation
    const mechLocalMs = this.mechanicalUtcMs - this.timezoneOffsetMinutes * 60000;
    const mechSecondsLocal = mechLocalMs / 1000;

    // Evaluate pendulum & anchor escapement
    const pendulumState = this.pendulum.evaluate(
      mechSecondsLocal,
      dt,
      powerState.fraction,
      this.paused ? 0 : this.speedMultiplier
    );
    const escapementState = evaluateEscapement(
      mechSecondsLocal,
      pendulumState.angleRad,
      pendulumState.maxAmplitudeRad,
      this.paused ? 0 : this.speedMultiplier
    );

    // Closed-form gear train evaluation (zero cumulative drift)
    this.gearTrain.evaluateAt(mechSecondsLocal, escapementState.escapeWheelOffsetRad);

    // Beat & midnight event detection for spatial audio
    const beatTriggered =
      !this.paused &&
      mechanicalActive &&
      Math.abs(this.speedMultiplier) <= 4 &&
      !Number.isNaN(this.lastBeatIndex) &&
      pendulumState.beatIndex !== this.lastBeatIndex;
    this.lastBeatIndex = pendulumState.beatIndex;

    const localDayIdx = Math.floor(mechLocalMs / 86_400_000);
    const midnightTriggered =
      !this.paused &&
      mechanicalActive &&
      !Number.isNaN(this.lastDayIndex) &&
      localDayIdx !== this.lastDayIndex;
    this.lastDayIndex = localDayIdx;

    // Astronomical snapshot for universe time
    const astronomy = this.astronomyCalc.compute(
      this.universeUtcMs,
      this.location,
      this.timezoneOffsetMinutes
    );

    // Perpetual Calendar evaluation
    const calendarDate = new Date(activeDisplayUtcMs);
    const calendar = evaluatePerpetualCalendar(calendarDate, false);

    // Lunar mechanical vs astronomical comparison
    const lunarComparison = computeLunarComparison(
      this.gearTrain.getLunarPreset(),
      this.mechanicalUtcMs,
      astronomy.lunarPhaseDeg
    );

    // Planetary mechanical vs astronomical comparison (calibrated at J2000.0)
    const elapsedDaysFromJ2000 = (this.mechanicalUtcMs - this.calibrationEpochMs) / 86_400_000;
    const planetaryDrifts = {} as Record<PlanetKey, PlanetaryDriftReport>;

    for (const p of PLANET_CATALOG) {
      const mechPeriodDays = this.gearTrain.getPeriodDays(p.gearId);
      const mechLonDeg = normDeg(
        p.j2000MeanLongitudeDeg + (elapsedDaysFromJ2000 / mechPeriodDays) * 360
      );
      const astroLonDeg = astronomy.planets[p.key].heliocentricLongitudeDeg;
      planetaryDrifts[p.key] = {
        planet: p.key,
        mechanicalLonDeg: mechLonDeg,
        astronomicalLonDeg: astroLonDeg,
        errorDeg: signedDegDiff(mechLonDeg, astroLonDeg),
        mechanicalPeriodDays: mechPeriodDays,
        astronomicalPeriodDays: p.orbitalPeriodDays
      };
    }

    // Dial hands (clockwise = negative around +Z; 0 rad = 12 o'clock top)
    // Derived strictly from the GearTrain nodes so Watchmaker overrides visibly move the hands!
    const secNode = this.gearTrain.getNode('central_seconds_wheel')!;
    const minNode = this.gearTrain.getNode('center_wheel')!;
    const hrNode = this.gearTrain.getNode('hour_wheel')!;
    const h24Node = this.gearTrain.getNode('solar_24_wheel')!;

    // Compute exact local time-of-day hand angles aligned with gear speeds
    const mechSecOfDay = ((mechSecondsLocal % 86400) + 86400) % 86400;
    const secScale = Math.abs(secNode.rpm / 1.0);
    const minScale = Math.abs(minNode.rpm / (1 / 60));
    const hrScale = Math.abs(hrNode.rpm / (1 / 720));
    const h24Scale = Math.abs(h24Node.rpm / (1 / 1440));

    const tickSecOffset = -escapementState.escapeWheelOffsetRad / TWO_PI * 60;
    const effectiveSec = mechSecOfDay + tickSecOffset;

    const secondAngleRad = -((effectiveSec % 60) / 60) * TWO_PI * secScale;
    const minuteAngleRad = -((effectiveSec / 3600) % 1) * TWO_PI * minScale;
    const hourAngleRad = -((effectiveSec / 43200) % 1) * TWO_PI * hrScale;
    const hour24AngleRad = -((effectiveSec / 86400) % 1) * TWO_PI * h24Scale;

    const utcSecOfDay = (((this.mechanicalUtcMs / 1000) % 86400) + 86400) % 86400;
    const utc24AngleRad = -((utcSecOfDay / 86400) % 1) * TWO_PI;

    const siderealAngleRad = -(astronomy.lmstHours / 24) * TWO_PI;
    const solarZodiacAngleRad = -(astronomy.solarLongitudeDeg / 360) * TWO_PI;
    // Equation of Time sub-indicator: maps -18..+18 min onto -60..+60 deg arc
    const equationOfTimeAngleRad = -(astronomy.equationOfTimeMinutes / 18) * (Math.PI / 3);

    return {
      universeUtcMs: this.universeUtcMs,
      mechanicalUtcMs: this.mechanicalUtcMs,
      speedMultiplier: this.speedMultiplier,
      paused: this.paused,
      operatingMode: this.operatingMode,
      calculationMode: this.calculationMode,
      activeDemo: this.activeDemo,
      explodeFactor: this.explodeFactor,
      xrayFactor: this.xrayFactor,
      astronomyBlend: this.astronomyBlend,
      timezoneOffsetMinutes: this.timezoneOffsetMinutes,
      location: this.location,
      pendulum: pendulumState,
      escapement: escapementState,
      calendar,
      powerReserve: powerState,
      astronomy,
      lunarComparison,
      planetaryDrifts,
      hands: {
        secondAngleRad,
        minuteAngleRad,
        hourAngleRad,
        hour24AngleRad,
        utc24AngleRad,
        siderealAngleRad,
        solarZodiacAngleRad,
        equationOfTimeAngleRad
      },
      isReversing: this.speedMultiplier < 0 && !this.paused,
      highSpeedAveraging: Math.abs(this.speedMultiplier) > 60 && !this.paused,
      beatTriggered,
      midnightTriggered
    };
  }
}
