# KRONOS — Mechanical Engineering Documentation

## 1. Kinematic Graph Architecture

KRONOS implements a rendering-independent mechanical dependency graph (`src/mechanics/GearTrain.ts`) decoupled from Three.js. Every functional gear is solved mathematically from its parent node:

- **Pitch diameter**: $d = m \cdot N$
- **External center distance**: $C = \dfrac{m (N_A + N_B)}{2}$
- **External angular velocity**: $\omega_B = -\omega_A \cdot \dfrac{N_A}{N_B}$
- **Coaxial shaft coupling**: $\omega_B = \omega_A$
- **Tooth-in-valley phase alignment**: At contact angle $\phi$, the child's initial phase offset $\theta_{0,B}$ is computed analytically so that every mating tooth aligns cleanly into its opposing valley without visual or geometric intersection.

### Zero Cumulative Drift
All gear angles are evaluated in **closed form** from the shared simulation timestamp (`mechanicalSeconds`) modulo integer revolutions, eliminating floating-point frame accumulation drift across time jumps of $\pm 10,000$ years.

## 2. Going Train & Timekeeping Verification

1. **Mainspring Barrel (`04.02`, 96 teeth, $m = 2.6\text{ mm}$)** drives **Center Pinion (`04.07`, 12 teeth)** at an exact $8:1$ step-up ratio (1 barrel revolution per 8 hours; 10 turns = 80-hour power reserve).
2. **Center Wheel (`04.08`, 80 teeth, $m = 2.2\text{ mm}$)** completes **1 revolution per hour clockwise** (`-1/60 RPM`), directly carrying the Breguet Minute Hand.
3. **Third Pinion (`04.11`, 10 teeth)** & **Third Wheel (`04.12`, 75 teeth, $m = 2.0\text{ mm}$)** drive **Escape Pinion (`04.16`, 10 teeth)** for a compound ratio $(80/10)\times(75/10) = 60.000$ exact.
4. **Escape Wheel (`04.17`, 30 deadbeat club teeth)** rotates clockwise at **1.000000 RPM** regulated by the **Deadbeat Anchor Escapement (`04.18a`)** and **Compensated Gridiron Seconds Pendulum (`04.29`)** ($T = 2.000\text{ s}$, 1 beat/s, effective $L_0 = 0.993621\text{ m}$).
5. **Central Seconds Transfer (`04.14` 48T → `04.15` 32T → `04.18` 48T)** solves an exact isosceles triangle back to `(0, 0)` so the central Sweep Seconds Hand rotates clockwise at **-1.000000 RPM**.

## 3. Coaxial Motion Work & Daily Carrier

- **12-Hour Reduction**: Cannon Pinion (`15T`) → Minute Wheel (`45T`) [$15+45=60$], coaxial Minute Pinion (`12T`) → Hour Wheel (`48T`) [$12+48=60$]. Both pairs share $C = 60.0\text{ mm}$, returning the Hour Wheel strictly coaxially to `(0, 0)` at **-1/720 RPM** (1 rev / 12 hours CW).
- **24-Hour Reduction**: Hour Drive Pinion (`20T`) → 24h Intermediate (`40T`) [$20+40=60$], coaxial Return Pinion (`30T`) → 24-Hour Solar Wheel (`30T`) [$30+30=60$], returning coaxially to `(0, 0)` at **-1/1440 RPM** (1 rev / 24 hours CW).

## 4. Automated Integrity Verification

Press **`D`** inside KRONOS to open the live 3D **Mechanical Integrity Inspector** (overlaying pitch circles, shaft axes, and mesh contact markers) or run `bun run test` to execute automated Vitest assertions checking connectivity, center-distance error ($< 0.05\text{ mm}$), module equality, involute clearance, hand speeds, and zero drift.
