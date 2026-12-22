/**
 * Mainspring Barrel Power Reserve simulation (80-hour / 10-turn regulator barrel).
 * Supports Watchmaker winding and "The Clock Stops" rundown demonstration.
 */

export interface PowerReserveState {
  /** Normalized energy remaining 0.0 (depleted) .. 1.0 (fully wound) */
  fraction: number;
  hoursRemaining: number;
  maxHours: number;
  barrelTurnsRemaining: number;
  maxBarrelTurns: number;
  isDepleted: boolean;
  isLowWarning: boolean;
  /** True during accelerated rundown demonstration ("The Clock Stops") */
  rundownDemoActive: boolean;
}

export class PowerReserve {
  public readonly maxHours = 80;
  public readonly maxBarrelTurns = 10; // 1 rev per 8 hours on Great Wheel (04.02)
  private fraction = 0.88;
  private rundownDemoActive = false;

  public getFraction(): number {
    return this.fraction;
  }

  public setFraction(value: number): void {
    this.fraction = Math.max(0, Math.min(1, value));
  }

  public isRundownDemoActive(): boolean {
    return this.rundownDemoActive;
  }

  public startRundownDemo(): void {
    this.rundownDemoActive = true;
    // Start near the final moments of the power reserve so the user watches the pendulum lose amplitude & stop over ~10 seconds
    this.fraction = 0.14;
  }

  public stopRundownDemo(): void {
    this.rundownDemoActive = false;
  }

  /**
   * Advances winding crown by `turns` clicks (adds reserve cleanly up to 1.0).
   */
  public wind(amountFraction = 0.12): number {
    const prev = this.fraction;
    this.rundownDemoActive = false;
    this.fraction = Math.min(1, this.fraction + Math.max(0, amountFraction));
    return this.fraction - prev;
  }

  public fullWind(): void {
    this.rundownDemoActive = false;
    this.fraction = 1.0;
  }

  /**
   * Updates stored spring energy.
   * In normal LIVE/Precision operation, the clock is kept auto-wound unless the visitor
   * activates Mechanical Watchmaker rundown or "The Clock Stops" demo.
   */
  public step(deltaRealSeconds: number, mechanicalMode: boolean, allowDrain: boolean): PowerReserveState {
    if (this.rundownDemoActive) {
      // Drain remaining 14% over ~9 seconds so the stop is dramatic and legible
      this.fraction = Math.max(0, this.fraction - deltaRealSeconds * 0.016);
    } else if (mechanicalMode && allowDrain && this.fraction > 0) {
      // Authentic 80-hour physical drain rate (1 / 288,000 s per second)
      this.fraction = Math.max(0, this.fraction - deltaRealSeconds / (this.maxHours * 3600));
    }

    return this.getState();
  }

  public getState(): PowerReserveState {
    return {
      fraction: this.fraction,
      hoursRemaining: this.fraction * this.maxHours,
      maxHours: this.maxHours,
      barrelTurnsRemaining: this.fraction * this.maxBarrelTurns,
      maxBarrelTurns: this.maxBarrelTurns,
      isDepleted: this.fraction <= 0.001,
      isLowWarning: this.fraction < 0.15,
      rundownDemoActive: this.rundownDemoActive
    };
  }
}
