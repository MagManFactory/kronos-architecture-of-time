/**
 * Precision Compensated Seconds Pendulum physics model.
 * Standard half-period (beat) = 1.000 s (full period T = 2.000 s) at L0 = g / pi^2 = 0.993621 m.
 * Watchmaker Mode allows adjusting effective pendulum length L and starting/stopping oscillation.
 */

export const STANDARD_GRAVITY = 9.80665; // m/s^2
export const NOMINAL_PENDULUM_LENGTH = STANDARD_GRAVITY / (Math.PI * Math.PI); // 0.993621386 m

export interface PendulumState {
  lengthMeters: number;
  running: boolean;
  maxAmplitudeRad: number; // nominal ~0.075 rad (~4.3 deg)
  currentAmplitudeRad: number;
  angleRad: number;
  angularVelocityRadPerSec: number;
  periodSeconds: number;
  /** Clock rate multiplier relative to true time (>1 fast, <1 slow) */
  rateMultiplier: number;
  dailyRateErrorSeconds: number;
  /** Beat count (increments once per half-period tick or tock) */
  beatIndex: number;
  /** Whether the latest beat was a 'tick' (even) or 'tock' (odd) */
  beatParity: 'tick' | 'tock';
}

export class Pendulum {
  private lengthMeters = NOMINAL_PENDULUM_LENGTH;
  private running = true;
  private nominalAmplitudeRad = 0.078; // ~4.47 deg, authentic regulator arc
  private currentAmplitudeRad = 0.078;
  private phaseRad = 0;

  public getLength(): number {
    return this.lengthMeters;
  }

  public setLength(meters: number): void {
    this.lengthMeters = Math.max(0.85, Math.min(1.15, meters));
  }

  public isRunning(): boolean {
    return this.running;
  }

  public setRunning(running: boolean): void {
    this.running = running;
    if (running && this.currentAmplitudeRad < 0.01) {
      this.currentAmplitudeRad = this.nominalAmplitudeRad * 0.45;
    }
  }

  public reset(): void {
    this.lengthMeters = NOMINAL_PENDULUM_LENGTH;
    this.running = true;
    this.currentAmplitudeRad = this.nominalAmplitudeRad;
  }

  public getPeriodSeconds(): number {
    return 2 * Math.PI * Math.sqrt(this.lengthMeters / STANDARD_GRAVITY);
  }

  public getRateMultiplier(): number {
    // Shorter pendulum -> smaller period -> clock runs faster
    return 2.0 / this.getPeriodSeconds();
  }

  public getDailyRateErrorSeconds(): number {
    return (this.getRateMultiplier() - 1.0) * 86400;
  }

  /**
   * Evaluates pendulum state at `mechanicalSeconds` while smoothly decaying or restoring
   * amplitude based on power reserve and running state (used by "The Clock Stops" & "Opening Cinematic").
   */
  public evaluate(
    mechanicalSeconds: number,
    realDeltaSeconds: number,
    powerReserveFraction: number,
    speedMultiplier: number
  ): PendulumState {
    const period = this.getPeriodSeconds();
    const rateMultiplier = this.getRateMultiplier();
    const hasEnergy = this.running && powerReserveFraction > 0.001;

    // Smooth amplitude envelope: decays gently when stopped or mainspring depleted
    const targetAmp = hasEnergy
      ? this.nominalAmplitudeRad * Math.min(1, 0.35 + powerReserveFraction * 3.0)
      : 0;

    const tau = hasEnergy ? 1.4 : 2.8;
    const blend = 1 - Math.exp(-Math.max(0, realDeltaSeconds) / tau);
    this.currentAmplitudeRad += (targetAmp - this.currentAmplitudeRad) * blend;
    if (!hasEnergy && this.currentAmplitudeRad < 0.0004) {
      this.currentAmplitudeRad = 0;
    }

    // At high time-machine speeds (> 20x), show a calm averaged oscillation amplitude envelope
    // so the pendulum never aliases chaotically.
    const absSpeed = Math.abs(speedMultiplier);
    let angleRad: number;
    let angularVelocityRadPerSec: number;

    if (absSpeed <= 20) {
      // Exact lockstep with mechanical time: 1 full cycle = 2.0 mechanical seconds
      const omega = Math.PI; // 2*pi / 2.0s
      this.phaseRad = (mechanicalSeconds % 2.0) * omega;
      angleRad = this.currentAmplitudeRad * Math.sin(this.phaseRad);
      angularVelocityRadPerSec = this.currentAmplitudeRad * omega * Math.cos(this.phaseRad);
    } else {
      // Smooth continuous oscillation at visual cadence to avoid stroboscopic aliasing
      this.phaseRad = (this.phaseRad + realDeltaSeconds * Math.PI * 2.2) % (Math.PI * 2);
      const dampedAmp = this.currentAmplitudeRad * 0.65;
      angleRad = dampedAmp * Math.sin(this.phaseRad);
      angularVelocityRadPerSec = dampedAmp * Math.PI * 2.2 * Math.cos(this.phaseRad);
    }

    const beatIndex = Math.floor(mechanicalSeconds);
    const beatParity: 'tick' | 'tock' = Math.abs(beatIndex) % 2 === 0 ? 'tick' : 'tock';

    return {
      lengthMeters: this.lengthMeters,
      running: hasEnergy,
      maxAmplitudeRad: this.nominalAmplitudeRad,
      currentAmplitudeRad: this.currentAmplitudeRad,
      angleRad,
      angularVelocityRadPerSec,
      periodSeconds: period,
      rateMultiplier,
      dailyRateErrorSeconds: this.getDailyRateErrorSeconds(),
      beatIndex,
      beatParity
    };
  }
}
