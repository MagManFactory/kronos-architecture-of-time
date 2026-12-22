# KRONOS — Museum & Exhibition Kiosk Configuration Guide

KRONOS is engineered for continuous 24+ hour unattended operation on museum kiosks, 4K touchscreens, and gallery installations.

## 1. URL Configuration Parameters

Launch KRONOS with any combination of query parameters:

| Parameter | Accepted Values | Effect |
|---|---|---|
| `mode` | `live`, `explore`, `explode`, `timemachine`, `xray`, `astronomy`, `watchmaker`, `gallery`, `kiosk` | Launches directly into the chosen mode. `kiosk` enables auto-Gallery, inactivity reset, and disables visitor keyboard shortcuts. |
| `theme` | `white`, `midnight`, `atelier` | Sets the default exhibition environment. |
| `audio` | `off`, `silent`, `mechanical`, `chimes`, `atmospheric` | Configures initial spatial audio profile. |
| `quality` | `low`, `medium`, `high`, `exhibition` | Sets pixel ratio cap and shadow map resolution (up to 4096px shadows for 4K kiosks). |
| `language` | `en`, `fr`, `de` | Selects visitor UI copy language. |
| `institution` | URL-encoded string (e.g., `Science%20Museum%20London`) | Displays institutional exhibition identity alongside discreet Core Loop Studio attribution without modifying source code. |
| `skipIntro` | `1` | Suppresses the 20-second Opening Cinematic on startup. |

### Example Kiosk Launch URL
```
http://localhost:8080/?mode=kiosk&theme=midnight&quality=exhibition&audio=mechanical&language=en&institution=Mus%C3%A9e%20d%27Horlogerie
```

## 2. Hidden Administrative Panel

Exhibition staff can access live kiosk controls at any time—even when visitor keyboard shortcuts are locked:
- **Keyboard**: Press **`Ctrl + Shift + A`**
- **Touch / Mouse**: **Triple-click** the `KRONOS` wordmark in the upper-left corner.

From the Admin panel, staff can update institutional branding, toggle Kiosk auto-reset, adjust inactivity reset timeout (15–600 s), and lock/unlock visitor keyboard shortcuts.

## 3. Offline Deployment & Reliability

- **Zero External Network Dependencies**: All fonts, PBR textures, geometry, and spatial audio are generated or bundled locally inside `dist/`.
- **WebGL Context-Loss Recovery**: Built-in `webglcontextlost` / `webglcontextrestored` listeners pause and cleanly resume the render loop without requiring a browser restart.
- **24+ Hour Operation**: Closed-form kinematic evaluation prevents numerical drift, and throttled UI telemetry (~10 Hz) prevents garbage-collection spikes during multi-day runs.
