import { describe, it, expect } from 'vitest';
import { GearTrain } from '../src/mechanics/GearTrain.ts';
import { computeGearProfile2D, checkMeshClearance } from '../src/mechanics/GearGeometry.ts';
import { evaluatePerpetualCalendar, isGregorianLeapYear } from '../src/mechanics/Calendar.ts';
import { computeLunarComparison, LUNAR_PRESETS } from '../src/mechanics/LunarDrive.ts';
import { Pendulum, NOMINAL_PENDULUM_LENGTH } from '../src/mechanics/Pendulum.ts';
import { evaluateEscapement } from '../src/mechanics/Escapement.ts';
import { PLANET_CATALOG } from '../src/astronomy/AstronomyEngine.ts';

describe('KRONOS Mechanical Engineering & Gear Train Integrity', () => {
  it('passes full kinematic dependency graph integrity validation with zero warnings', () => {
    const train = new GearTrain('precision-1039y');
    const report = train.validateIntegrity();

    expect(report.disconnectedNodeIds).toEqual([]);
    expect(report.warnings).toEqual([]);
    expect(report.allPassed).toBe(true);
    expect(report.totalNodes).toBeGreaterThanOrEqual(45);
    expect(report.meshChecks.length).toBeGreaterThanOrEqual(20);
    for (const check of report.meshChecks) {
      expect(check.passed).toBe(true);
      expect(check.moduleMatch).toBe(true);
      expect(check.directionCorrect).toBe(true);
      expect(check.interferenceDetected).toBe(false);
      expect(check.distanceErrorMm).toBeLessThan(0.05);
    }
  });

  it('delivers exact clockwise speeds for seconds, minutes, hours, and 24-hour hands', () => {
    const train = new GearTrain();
    const report = train.validateIntegrity();

    // Negative RPM = clockwise when facing +Z dial
    expect(report.secondHandRpm).toBeCloseTo(-1.0, 9);
    expect(report.minuteHandRpm).toBeCloseTo(-1 / 60, 9);
    expect(report.hourHandRpm).toBeCloseTo(-1 / 720, 9);
    expect(report.twentyFourHourRpm).toBeCloseTo(-1 / 1440, 9);

    // Sidereal ratio accuracy (< 5 ppm from 1.002737909)
    expect(Math.abs(report.siderealRatio - 1.002737909) / 1.002737909).toBeLessThan(5e-6);
  });

  it('matches all 8 planetary sidereal periods within 12 ppm using real integer gear trains', () => {
    const train = new GearTrain();
    for (const planet of PLANET_CATALOG) {
      const mechPeriod = train.getPeriodDays(planet.gearId);
      const relErr = Math.abs(mechPeriod - planet.orbitalPeriodDays) / planet.orbitalPeriodDays;
      expect(relErr).toBeLessThan(1.2e-5);
    }
  });

  it('maintains zero cumulative rotational drift across forward and reverse ±10,000-year jumps', () => {
    const train = new GearTrain();
    const t0 = 1_750_000_000;
    train.evaluateAt(t0);
    const snapshotBefore = train.getAllNodes().map((n) => n.angle);

    // Jump +10,000 years, then -20,000 years, then back to exact t0
    const tenThousandYearsSec = 10_000 * 365.2425 * 86400;
    train.evaluateAt(t0 + tenThousandYearsSec);
    train.evaluateAt(t0 - tenThousandYearsSec);
    train.evaluateAt(t0);
    const snapshotAfter = train.getAllNodes().map((n) => n.angle);

    for (let i = 0; i < snapshotBefore.length; i++) {
      expect(snapshotAfter[i]).toBeCloseTo(snapshotBefore[i], 10);
    }
  });

  it('generates valid non-interfering involute tooth profiles for mating pairs', () => {
    const m = 0.0022;
    const gearA = computeGearProfile2D({ teeth: 80, module: m });
    const gearB = computeGearProfile2D({ teeth: 10, module: m });
    const C = (m * (80 + 10)) / 2;

    expect(gearA.pitchRadius).toBeCloseTo((m * 80) / 2, 9);
    expect(gearB.pitchRadius).toBeCloseTo((m * 10) / 2, 9);
    expect(gearA.outerContour.length).toBeGreaterThan(200);

    const clearance = checkMeshClearance(gearA, gearB, C);
    expect(clearance.hasInterference).toBe(false);
    expect(clearance.clearanceAtoB).toBeGreaterThan(0);
    expect(clearance.clearanceBtoA).toBeGreaterThan(0);
  });

  it('supports Watchmaker lunar wheel swapping with measurably different century drift', () => {
    const train59 = new GearTrain('simple-59');
    const train135 = new GearTrain('classic-135');
    const train1039 = new GearTrain('precision-1039y');

    expect(train59.validateIntegrity().allPassed).toBe(true);
    expect(train135.validateIntegrity().allPassed).toBe(true);
    expect(train1039.validateIntegrity().allPassed).toBe(true);

    expect(LUNAR_PRESETS['simple-59'].synodicDays).toBeCloseTo(29.5, 6);
    expect(LUNAR_PRESETS['classic-135'].synodicDays).toBeCloseTo(29.53125, 6);
    expect(LUNAR_PRESETS['precision-1039y'].synodicDays).toBeCloseTo(29.5306667, 6);

    // After 100 years, simple-59 drifts way more than precision-1039y
    const targetMs = Date.UTC(2100, 0, 6, 18, 14, 0);
    const comp59 = computeLunarComparison('simple-59', targetMs, 0);
    const comp1039 = computeLunarComparison('precision-1039y', targetMs, 0);
    expect(Math.abs(comp59.preset.errorDaysPerLunation)).toBeGreaterThan(
      Math.abs(comp1039.preset.errorDaysPerLunation) * 100
    );
  });

  it('computes accurate pendulum period & rate sensitivity for Watchmaker adjustment', () => {
    const pend = new Pendulum();
    expect(pend.getPeriodSeconds()).toBeCloseTo(2.0, 5);
    expect(pend.getRateMultiplier()).toBeCloseTo(1.0, 5);

    // Shorter pendulum runs faster
    pend.setLength(NOMINAL_PENDULUM_LENGTH * 0.96);
    expect(pend.getRateMultiplier()).toBeGreaterThan(1.01);
    expect(pend.getDailyRateErrorSeconds()).toBeGreaterThan(1000);

    // Longer pendulum runs slower
    pend.setLength(NOMINAL_PENDULUM_LENGTH * 1.04);
    expect(pend.getRateMultiplier()).toBeLessThan(0.99);

    // Deadbeat escapement evaluates lock, impulse, and drop cleanly across a 1s beat
    const lock = evaluateEscapement(0.2, 0.02, 0.078, 1);
    const impulse = evaluateEscapement(0.72, 0.05, 0.078, 1);
    const drop = evaluateEscapement(0.92, 0.07, 0.078, 1);
    expect(lock.phase).toContain('locked');
    expect(impulse.phase).toContain('impulse');
    expect(drop.phase).toContain('drop');
  });

  it('handles Gregorian Perpetual Calendar leap years and 400-year century exceptions accurately', () => {
    expect(isGregorianLeapYear(2000)).toBe(true);
    expect(isGregorianLeapYear(2100)).toBe(false);
    expect(isGregorianLeapYear(2200)).toBe(false);
    expect(isGregorianLeapYear(2300)).toBe(false);
    expect(isGregorianLeapYear(2400)).toBe(true);

    const feb29_2000 = evaluatePerpetualCalendar(new Date('2000-02-29T12:00:00Z'), true);
    expect(feb29_2000.isLeapYear).toBe(true);
    expect(feb29_2000.isQuadricentennialLeapYear).toBe(true);
    expect(feb29_2000.daysInMonth).toBe(29);
    expect(feb29_2000.grandLeverDepth).toBe(2);

    const feb28_2100 = evaluatePerpetualCalendar(new Date('2100-02-28T12:00:00Z'), true);
    expect(feb28_2100.isLeapYear).toBe(false);
    expect(feb28_2100.isCenturyExceptionYear).toBe(true);
    expect(feb28_2100.centuryOverrideActive).toBe(true);
    expect(feb28_2100.daysInMonth).toBe(28);
    expect(feb28_2100.grandLeverDepth).toBe(3);

    const dec31_2399 = evaluatePerpetualCalendar(new Date('2399-12-31T12:00:00Z'), true);
    expect(dec31_2399.daysInMonth).toBe(31);
    expect(dec31_2399.grandLeverDepth).toBe(0);
  });
});
