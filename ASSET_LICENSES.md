# Asset Provenance & Open-Source Licenses

KRONOS — The Architecture of Time is engineered for **100% self-contained, offline museum exhibition reliability** with zero runtime dependency on external CDNs, stock texture servers, or paid APIs.

## 1. Visual, Mechanical, Audio & Texture Assets

| Asset Category | Source & Generation Method | License / Provenance |
|---|---|---|
| 3D Involute Gears, Pinions, Plates, Bridges, Hands, Pedestal, Enclosure | Procedurally generated in TypeScript (`src/mechanics/GearGeometry.ts`, `src/rendering/GearMeshFactory.ts`, `src/rendering/KronosInstrument.ts`) | Original work by Core Loop Studio |
| Celestial Dial Enamel, Roman Numerals, Zodiac Ring, Manufacturer Plaque | Procedurally rendered via HTML5 Canvas (`src/materials/ProceduralTextures.ts`) | Original work by Core Loop Studio |
| Brushed Metal, Côtes de Genève, Walnut Wood Grain, Planetary Surface Maps & Saturn Rings | Deterministically synthesized procedural PBR albedo, roughness, and bump maps (`src/materials/ProceduralTextures.ts`) | Original work by Core Loop Studio |
| Studio HDR Reflection Maps (Museum White, Midnight Observatory, Atelier) | Procedurally generated via Three.js `PMREMGenerator` light-studio scenes (`src/environments/EnvironmentManager.ts`) | Original work by Core Loop Studio |
| Spatial Audio (Escapement Tick/Tock, Winding Ratchet, Disassembly Cues, Westminster Chimes) | Procedurally synthesized via Web Audio API (`src/audio/SpatialAudioEngine.ts`) | Original work by Core Loop Studio |

## 2. Bundled Software Libraries & Local Typography

| Package | Version | Purpose | License |
|---|---|---|---|
| `three` | ^0.172.0 | WebGL 2 PBR 3D rendering engine | MIT |
| `astronomy-engine` | ^2.1.19 | VSOP87 / ELP2000-derived astronomical ephemeris | MIT |
| `gsap` | ^3.12.7 | Precision camera & exploded-view choreography easing | Standard GSAP License |
| `@fontsource/inter` | ^5.1.1 | Locally bundled Inter UI typography (offline-safe) | SIL Open Font License 1.1 |
| `@fontsource/ibm-plex-sans` | ^5.1.1 | Locally bundled IBM Plex Sans typography | SIL Open Font License 1.1 |
| `@fontsource/ibm-plex-mono` | ^5.1.1 | Locally bundled IBM Plex Mono technical tabular numerals | SIL Open Font License 1.1 |
| `vite` / `typescript` / `vitest` | devDependencies | Build toolchain and automated test runner | MIT / Apache-2.0 |
