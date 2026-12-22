# KRONOS — Performance, Compatibility & Known Limitations

## 1. Performance & Quality Tiers

| Quality Tier | Target Hardware | Max Device Pixel Ratio | Shadow Map Resolution |
|---|---|---|---|
| `low` | Older laptops / integrated mobile GPUs | `1.0×` | Shadows off |
| `medium` | Standard tablets (iPad, Android) | `1.5×` | `1024 × 1024` PCFSoft |
| `high` (Default) | Apple Silicon Macs, modern desktop GPUs | `2.0×` | `2048 × 2048` PCFSoft |
| `exhibition` | Dedicated 4K museum kiosk GPUs | `2.5×` | `4096 × 4096` PCFSoft |

### Optimization Measures
- **Procedural Geometry & Memory**: Involute gear flank sampling adapts automatically to tooth count (`4` flank samples for pinions/medium wheels, `2` for ultra-fine 100+ tooth planetary wheels) to keep vertex counts sleek while remaining visually smooth at macro zoom.
- **Throttled UI Telemetry**: DOM telemetry updates at ~10 Hz with structural diffing so the WebGL 2 loop runs free of layout thrashing at 60 FPS.
- **Cached Astronomical Searches**: Expensive sunrise/sunset and eclipse searches are cached per observer civil day and calendar year.
- **High-Speed Anti-Aliasing**: Above `20×` simulation speed, pendulum oscillation transitions to a smooth anti-aliased visual envelope and discrete escapement stepping blends out smoothly above `8×` to prevent stroboscopic flicker.

## 2. Browser & Hardware Compatibility
- Requires **WebGL 2** and **Web Audio API** (supported on modern Chrome, Safari, Edge, Firefox across macOS, Windows, Linux, iPadOS, and Android).
- Audio respects browser autoplay policies and unlocks cleanly on the first user click, tap, or keypress.

## 3. Known Limitations & Explicitly Simulated Mechanisms

Per strict horological transparency (Section 21), the following elements are documented as simplified or simulated rather than literal physical rigid-body assemblies:

1. **400-Year Gregorian Century Correction (`05.18`)**: Modeled and labeled explicitly as an **auxiliary simulated secular complication** paired with the 48-month perpetual program cam (`05.14`), accurately handling the 2000, 2100, 2200, 2300, and 2400 Gregorian leap exceptions.
2. **Reverse Time Operation (Time Machine / Demonstration E)**: Reversing time unwinds gears, planets, lunar phases, and calendar displays for educational clarity. In a literal mechanical movement, the barrel retaining click (`04.04`) and spring-loaded calendar jumpers prevent backward torque transfer; KRONOS displays an explicit simulation disclaimer whenever running in reverse.
3. **Exploded View Motion**: During disassembly, separated gears continue rotating at their coupled-state angular velocities as an explanatory visualization (clearly noted in the Explode drawer).
4. **Planetary Scale Compression**: Both Instrument View and Astronomy View use logarithmically compressed orbital radii and enlarged planetary diameters so all eight planets remain legible simultaneously; the exact disclosure is shown in Astronomy Mode.
5. **Deep-Time Ephemeris (> 4000 CE / < 0 CE)**: Outside verified VSOP87/ELP2000 ranges, planetary positions use first-order Keplerian extrapolation and are explicitly flagged as `EXTRAPOLATED` in the telemetry bar.
6. **Equation of Time Cam (`01.09`)**: Driven analytically from solar right ascension vs mean longitude rather than a physical contact-force cam follower simulation.
7. **Spatial Audio**: Synthesized procedurally via Web Audio API oscillators and filters rather than recorded impulse responses of a physical brass regulator.
