import { describe, it, expect } from 'vitest';
import {
  AstronomyCalculator,
  PRESET_LOCATIONS,
  computeHumanLifetime,
  classifyEphemerisValidity
} from '../src/astronomy/AstronomyEngine.ts';
import { SimulationController } from '../src/simulation/SimulationController.ts';

describe('KRONOS Astronomical Calculation Engine', () => {
  const calc = new AstronomyCalculator();
  const geneva = PRESET_LOCATIONS[0];

  it('computes accurate solar ecliptic longitude at equinoxes and solstices', () => {
    const vernal = calc.compute(Date.UTC(2026, 2, 20, 14, 46, 0), geneva, -60);
    // Near 0° or 360° Aries
    const vernalDist = Math.min(vernal.solarLongitudeDeg, 360 - vernal.solarLongitudeDeg);
    expect(vernalDist).toBeLessThan(0.5);

    const summer = calc.compute(Date.UTC(2026, 5, 21, 8, 24, 0), geneva, -120);
    expect(summer.solarLongitudeDeg).toBeCloseTo(90, 0);

    const autumn = calc.compute(Date.UTC(2026, 8, 23, 0, 5, 0), geneva, -120);
    expect(autumn.solarLongitudeDeg).toBeCloseTo(180, 0);

    const winter = calc.compute(Date.UTC(2026, 11, 21, 20, 50, 0), geneva, -60);
    expect(winter.solarLongitudeDeg).toBeCloseTo(270, 0);
  });

  it('computes realistic sunrise, sunset, and seasonal daylight length by latitude', () => {
    const summer = calc.compute(Date.UTC(2026, 5, 21, 12, 0, 0), geneva, -120);
    const winter = calc.compute(Date.UTC(2026, 11, 21, 12, 0, 0), geneva, -60);

    expect(summer.sunriseLocalHour).not.toBeNull();
    expect(summer.sunsetLocalHour).not.toBeNull();
    expect(summer.daylightHours).toBeGreaterThan(15.0);
    expect(winter.daylightHours).toBeLessThan(9.2);
  });

  it('validates known New Moon & Full Moon lunar phases', () => {
    // Reference J2000 New Moon: 2000-01-06 18:14 UTC
    const newMoon = calc.compute(Date.UTC(2000, 0, 6, 18, 14, 0), geneva, 0);
    const newMoonDist = Math.min(newMoon.lunarPhaseDeg, 360 - newMoon.lunarPhaseDeg);
    expect(newMoonDist).toBeLessThan(2.0);
    expect(newMoon.lunarIllumination).toBeLessThan(0.02);
    expect(newMoon.lunarPhaseName).toBe('New Moon');

    // Half synodic month later (~14.765 days): Full Moon
    const fullMoon = calc.compute(Date.UTC(2000, 0, 21, 4, 40, 0), geneva, 0);
    expect(Math.abs(fullMoon.lunarPhaseDeg - 180)).toBeLessThan(5.0);
    expect(fullMoon.lunarIllumination).toBeGreaterThan(0.98);
    expect(fullMoon.lunarPhaseName).toBe('Full Moon');
  });

  it('keeps Equation of Time within authentic astronomical bounds (-17 to +15 min)', () => {
    for (let month = 0; month < 12; month++) {
      const snap = calc.compute(Date.UTC(2026, month, 15, 12, 0, 0), geneva, 0);
      expect(snap.equationOfTimeMinutes).toBeGreaterThan(-17);
      expect(snap.equationOfTimeMinutes).toBeLessThan(15.5);
    }
  });

  it('explicitly distinguishes high-precision ephemeris from ±10,000-year extrapolation', () => {
    expect(classifyEphemerisValidity(2026).validity).toBe('high-precision');
    expect(classifyEphemerisValidity(3200).validity).toBe('extended-ephemeris');
    expect(classifyEphemerisValidity(9500).validity).toBe('keplerian-extrapolation');
    expect(classifyEphemerisValidity(-6500).validity).toBe('keplerian-extrapolation');

    // Must never throw across +/- 10,000 years
    const farFuture = calc.compute(Date.UTC(2000, 0, 1) + 9500 * 365.2425 * 86400000, geneva, 0);
    const farPast = calc.compute(Date.UTC(2000, 0, 1) - 8500 * 365.2425 * 86400000, geneva, 0);
    expect(farFuture.validity).toBe('keplerian-extrapolation');
    expect(farPast.validity).toBe('keplerian-extrapolation');
    expect(farFuture.planets.earth.heliocentricLongitudeDeg).toBeGreaterThanOrEqual(0);
    expect(farPast.planets.mars.heliocentricLongitudeDeg).toBeGreaterThanOrEqual(0);
  });

  it('computes accurate One Human Lifetime orbital telemetry locally', () => {
    const report = computeHumanLifetime(new Date('1990-01-01T00:00:00Z'), new Date('2020-01-01T00:00:00Z'));
    expect(report.daysLived).toBeCloseTo(10957, 0);
    expect(report.solarOrbits).toBeCloseTo(30.0, 1);
    expect(report.saturnOrbits).toBeCloseTo(1.018, 2);
    expect(report.distanceTraveledKm).toBeGreaterThan(28_000_000_000);
  });

  it('runs SimulationController smoothly across Live, Accumulated Error, and Reverse Universe demos', () => {
    const sim = new SimulationController(Date.UTC(2026, 5, 21, 12, 0, 0));
    const f1 = sim.step(0.016);
    expect(f1.astronomy.planets.earth.heliocentricDistanceAU).toBeCloseTo(1.016, 2);

    sim.jumpAccumulatedErrorYears(1000);
    const f1000 = sim.step(0.016);
    expect(f1000.astronomy.yearDecimal).toBeGreaterThan(3000);
    expect(Number.isFinite(f1000.lunarComparison.phaseErrorDays)).toBe(true);
  });
});
