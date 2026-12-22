/**
 * Deadbeat Anchor Escapement kinematic solver.
 * Coordinates the 30-tooth escape wheel impulse release with the pendulum beat.
 * Supports ultra-slow-motion inspection ("One Second" signature demonstration).
 */

export type EscapementPhase =
  | 'locked-entry'
  | 'impulse-entry'
  | 'drop-to-exit'
  | 'locked-exit'
  | 'impulse-exit'
  | 'drop-to-entry';

export interface EscapementState {
  anchorAngleRad: number;
  /** Discrete/smoothed escape-wheel offset (radians) from uniform mean motion */
  escapeWheelOffsetRad: number;
  phase: EscapementPhase;
  /** Normalized 0..1 progress within the current 1-second beat */
  beatProgress: number;
  /** True on the exact frame/instant an impulse drop occurs */
  impulseEnergyRelease: number;
  activePallet: 'entry' | 'exit';
}

const TWO_PI = Math.PI * 2;
const ESCAPE_TEETH = 30;
const HALF_TOOTH_RAD = TWO_PI / (ESCAPE_TEETH * 2); // 6 degrees per 1-second beat

/**
 * Computes realistic deadbeat anchor escapement motion synchronized to the pendulum.
 * During each 1.0-second beat:
 *   0.00–0.58: Tooth rests dead-locked on the pallet jewel (zero advance, zero recoil)
 *   0.58–0.86: Pallet lifts across the inclined impulse face, pushing the pendulum
 *   0.86–1.00: Tooth drops sharply to lock against the opposite pallet (audible tick/tock!)
 */
export function evaluateEscapement(
  mechanicalSeconds: number,
  pendulumAngleRad: number,
  pendulumMaxAmpRad: number,
  speedMultiplier: number
): EscapementState {
  const absSpeed = Math.abs(speedMultiplier);
  const normPendulum = pendulumMaxAmpRad > 1e-4 ? pendulumAngleRad / pendulumMaxAmpRad : 0;

  // Anchor pivots through ~ +/- 0.145 rad (~8.3 deg) directly coupled to pendulum crutch
  const anchorAngleRad = normPendulum * 0.145;

  const beatFloat = ((mechanicalSeconds % 2) + 2) % 2; // 0..2 seconds (2 beats)
  const isFirstBeat = beatFloat < 1.0;
  const beatProgress = isFirstBeat ? beatFloat : beatFloat - 1.0;

  let phase: EscapementPhase;
  let stepFraction: number; // 0..1 advancement across the current half-tooth
  let impulseEnergyRelease = 0;

  if (beatProgress < 0.58) {
    phase = isFirstBeat ? 'locked-entry' : 'locked-exit';
    stepFraction = 0;
  } else if (beatProgress < 0.86) {
    phase = isFirstBeat ? 'impulse-entry' : 'impulse-exit';
    const u = (beatProgress - 0.58) / 0.28;
    // Smooth S-curve acceleration across the impulse plane
    stepFraction = 0.72 * (u * u * (3 - 2 * u));
    impulseEnergyRelease = Math.sin(u * Math.PI);
  } else {
    phase = isFirstBeat ? 'drop-to-exit' : 'drop-to-entry';
    const u = (beatProgress - 0.86) / 0.14;
    stepFraction = 0.72 + 0.28 * (1 - Math.pow(1 - u, 3));
    impulseEnergyRelease = Math.max(0, 1 - u * 2.5);
  }

  // Blend out discrete stepping smoothly above 8x speed so high-speed sweeps look fluid
  const stepWeight = absSpeed <= 4 ? 1.0 : absSpeed >= 12 ? 0.0 : 1 - (absSpeed - 4) / 8;

  // Uniform progression within the beat is `beatProgress`; actual deadbeat progression is `stepFraction`.
  // Signed difference (clockwise = negative around +Z):
  const escapeWheelOffsetRad = -(stepFraction - beatProgress) * HALF_TOOTH_RAD * stepWeight;

  return {
    anchorAngleRad,
    escapeWheelOffsetRad,
    phase,
    beatProgress,
    impulseEnergyRelease,
    activePallet: isFirstBeat ? 'entry' : 'exit'
  };
}
