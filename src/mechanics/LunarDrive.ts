/**
 * Mechanical Lunar Mechanism presets & synodic error analysis.
 * Supports Watchmaker Mode wheel swapping to compare historical vs high-precision lunar trains.
 */

export type LunarPresetId = 'simple-59' | 'classic-135' | 'precision-1039y';

export interface LunarGearPreset {
  id: LunarPresetId;
  label: string;
  p1: number;
  w1: number;
  p2: number;
  w2: number;
  synodicDays: number;
  errorDaysPerLunation: number;
  yearsPerDayError: number;
  description: string;
}

export const TRUE_SYNODIC_MONTH_DAYS = 29.530588853;

function createPreset(
  id: LunarPresetId,
  label: string,
  p1: number,
  w1: number,
  p2: number,
  w2: number,
  description: string
): LunarGearPreset {
  const synodicDays = (w1 / p1) * (w2 / p2);
  const errorDaysPerLunation = synodicDays - TRUE_SYNODIC_MONTH_DAYS;
  const lunationsPerDayError = 1 / Math.abs(errorDaysPerLunation);
  const yearsPerDayError = (lunationsPerDayError * TRUE_SYNODIC_MONTH_DAYS) / 365.24219;
  return {
    id,
    label,
    p1,
    w1,
    p2,
    w2,
    synodicDays,
    errorDaysPerLunation,
    yearsPerDayError,
    description
  };
}

export const LUNAR_PRESETS: Record<LunarPresetId, LunarGearPreset> = {
  'simple-59': createPreset(
    'simple-59',
    'Classic 59-Tooth (2.6 yr/day)',
    16,
    59,
    10,
    80, // Wait: (59/16) * (80/10) = 29.5000 exact!
    'Traditional pocket-watch 59-tooth approximation (29.5 days/lunation). Drifts by 1 full day every 2.64 years.'
  ),
  'classic-135': createPreset(
    'classic-135',
    'Haute Horlogerie 135-Tooth (122 yr/day)',
    16,
    56,
    16,
    135, // (56/16) * (135/16) = 3.5 * 8.4375 = 29.53125 exact!
    'Famous 135-tooth precision lunar train (29.53125 days/lunation). Drifts by 1 full day in 122.2 years.'
  ),
  'precision-1039y': createPreset(
    'precision-1039y',
    'KRONOS Compound 98×113 (1,039 yr/day)',
    15,
    98,
    25,
    113, // (98/15) * (113/25) = 29.53066667 exact!
    'KRONOS signature 4-wheel compound lunar drive (29.530667 days/lunation). Drifts by 1 full day only after 1,039 years.'
  )
};

export interface LunarMechanicalComparison {
  preset: LunarGearPreset;
  mechanicalAgeDays: number;
  mechanicalPhaseFraction: number; // 0 = New, 0.25 = First Qtr, 0.5 = Full, 0.75 = Last Qtr
  astronomicalAgeDays: number;
  astronomicalPhaseFraction: number;
  phaseErrorDays: number;
  phaseErrorDegrees: number;
  elapsedYearsFromCalibration: number;
}

/**
 * Computes the mechanical lunar phase relative to a calibration epoch (J2000 reference New Moon:
 * 2000-01-06T18:14:00Z) and compares it with an independently calculated astronomical lunar phase.
 */
export function computeLunarComparison(
  presetId: LunarPresetId,
  utcMs: number,
  astronomicalPhaseDeg: number, // 0..360 from astronomy-engine
  calibrationEpochMs = Date.UTC(2000, 0, 6, 18, 14, 0)
): LunarMechanicalComparison {
  const preset = LUNAR_PRESETS[presetId];
  const elapsedDays = (utcMs - calibrationEpochMs) / 86_400_000;
  const elapsedYearsFromCalibration = elapsedDays / 365.24219;

  const mechCycles = elapsedDays / preset.synodicDays;
  const mechanicalPhaseFraction = ((mechCycles % 1) + 1) % 1;
  const mechanicalAgeDays = mechanicalPhaseFraction * preset.synodicDays;

  const astronomicalPhaseFraction = (((astronomicalPhaseDeg / 360) % 1) + 1) % 1;
  const astronomicalAgeDays = astronomicalPhaseFraction * TRUE_SYNODIC_MONTH_DAYS;

  // Shortest signed angular discrepancy in days
  let diffFrac = mechanicalPhaseFraction - astronomicalPhaseFraction;
  if (diffFrac > 0.5) diffFrac -= 1;
  if (diffFrac < -0.5) diffFrac += 1;

  const phaseErrorDays = diffFrac * TRUE_SYNODIC_MONTH_DAYS;
  const phaseErrorDegrees = diffFrac * 360;

  return {
    preset,
    mechanicalAgeDays,
    mechanicalPhaseFraction,
    astronomicalAgeDays,
    astronomicalPhaseFraction,
    phaseErrorDays,
    phaseErrorDegrees,
    elapsedYearsFromCalibration
  };
}
