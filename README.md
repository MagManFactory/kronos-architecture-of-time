# KRONOS — The Architecture of Time

**A Core Loop Studio Interactive Exhibition Experience · Astronomical Instrument No. 001**

KRONOS is a photorealistic, mechanically functional 3D astronomical clock and planetary orrery running entirely inside a modern web browser. Engineered around a rendering-independent kinematic gear-train solver and a verified astronomical ephemeris engine, every visible gear meshes according to true involute pitch geometry and closed-form angular kinematics.

---

## Quick Start & Installation

### Prerequisites
- Node.js 20+ (or Bun 1.2+)
- Any modern WebGL 2 browser (Safari, Chrome, Edge, Firefox)

### Local Development
```bash
bun install        # or npm install
bun run dev        # starts Vite development server on http://127.0.0.1:5173
```

### Automated Mechanical & Astronomical Tests
```bash
bun run test       # runs headless Vitest suites in tests/mechanics.test.ts and tests/astronomy.test.ts
```

### Production Build & Static Hosting
```bash
bun run build      # type-checks with tsc and builds offline-ready static bundle in ./dist
npm start          # serves ./dist via zero-dependency Node server on http://localhost:8080
```

Because `vite.config.ts` uses `base: './'` and bundles all typography (`@fontsource/inter`, `@fontsource/ibm-plex-sans`, `@fontsource/ibm-plex-mono`), procedural PBR textures, and procedural Web Audio locally, the contents of `dist/` can be served from any conventional static web server (Nginx, Apache, Caddy, S3, local museum kiosk server) completely offline with zero external API or CDN calls.

---

## Architecture Overview

```
├── src/
│   ├── astronomy/       # Verified VSOP87/ELP2000 ephemeris (astronomy-engine) + ±10,000-yr extrapolation
│   ├── mechanics/       # Pure TypeScript kinematic graph, involute tooth profiles, escapement, pendulum, calendar, lunar trains, power reserve
│   ├── simulation/      # Shared closed-form time controller, Mechanical vs Precision modes, 5 signature demos
│   ├── materials/       # Physically based materials & 2048px procedural enamel/brushed-metal/planetary textures
│   ├── environments/    # Museum White, Midnight Observatory, Watchmaker's Atelier stages + PMREM studio HDR
│   ├── rendering/       # 3D beveled involute GearMeshFactory & 6-assembly KronosInstrument (130+ selectable parts)
│   ├── diagnostics/     # Hidden 3D Engineering Integrity Inspector (pitch circles, shaft axes, mesh contacts)
│   ├── cameras/         # OrbitControls, curated macro presets, 20s Opening Cinematic, infinite Gallery mode
│   ├── audio/           # Procedural spatial Web Audio (tick/tock, enclosure low-pass, ratchet, chimes)
│   ├── interactions/    # 3D raycast part selection, touch controls, keyboard shortcuts
│   ├── education/       # Externalized multilingual copy (EN / FR / DE)
│   └── ui/              # Minimalist Dieter Rams interface & hidden Exhibition Admin panel
├── tests/               # Headless mathematical verification suites (Vitest)
├── docs/                # Engineering, gear inventory, astronomical, kiosk & performance documentation
├── server.js            # Production Node.js static file server (PORT env var, default 8080)
└── ASSET_LICENSES.md    # Complete provenance & open-source license record
```

---

## Documentation Index
- [Mechanical Engineering Documentation](docs/MECHANICAL_ENGINEERING.md)
- [Gear Ratio & Component Inventory](docs/GEAR_RATIO_INVENTORY.md)
- [Astronomical Calculation Documentation](docs/ASTRONOMICAL_CALCULATIONS.md)
- [Museum & Kiosk Configuration Guide](docs/KIOSK_CONFIGURATION.md)
- [Performance, Compatibility & Known Limitations](docs/PERFORMANCE_AND_LIMITATIONS.md)
- [Asset Provenance & Licenses](ASSET_LICENSES.md)
