import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import gsap from 'gsap';
import { INSTRUMENT_CENTER_Y } from '../rendering/KronosInstrument.ts';

export type CameraPresetId =
  | 'home'
  | 'front'
  | 'rear'
  | 'escapement'
  | 'lunar'
  | 'calendar'
  | 'orrery'
  | 'astronomy'
  | 'explode'
  | 'watchmaker';

export interface CameraPose {
  position: [number, number, number];
  target: [number, number, number];
}

const C_Y = INSTRUMENT_CENTER_Y; // 1.24 m

export const CAMERA_PRESETS: Record<CameraPresetId, CameraPose> = {
  home: { position: [0.34, 1.04, 2.72], target: [0, 0.99, 0] },
  front: { position: [0.0, 1.05, 2.62], target: [0, 1.01, 0] },
  rear: { position: [-0.16, C_Y - 0.04, -1.92], target: [0, C_Y - 0.04, -0.05] },
  escapement: { position: [0.05, C_Y + 0.14, -0.44], target: [0.036, C_Y + 0.14, -0.075] },
  lunar: { position: [0.0, C_Y - 0.13, 0.56], target: [0, C_Y - 0.135, 0.075] },
  calendar: { position: [0.16, C_Y + 0.01, 0.62], target: [0.135, C_Y, 0.06] },
  orrery: { position: [0.62, C_Y + 0.96, 0.78], target: [0, C_Y + 0.62, 0] },
  astronomy: { position: [0.0, C_Y + 4.1, 5.1], target: [0, C_Y + 0.65, 0] },
  explode: { position: [1.95, C_Y + 0.38, 2.05], target: [0, C_Y + 0.08, 0] },
  watchmaker: { position: [-0.68, C_Y + 0.06, -1.24], target: [-0.04, C_Y - 0.02, -0.06] }
};

export interface OpeningCinematicHooks {
  onPhaseChange: (phaseIndex: number, caption: string) => void;
  onWindingEngage: () => void;
  onPendulumStart: () => void;
  onComplete: () => void;
}

export interface GalleryHooks {
  onExplodeTarget: (target: number) => void;
  onAstronomyTarget: (target: number) => void;
}

export class CameraRig {
  public readonly camera: THREE.PerspectiveCamera;
  public readonly controls: OrbitControls;

  private activeTween: gsap.core.Tween | null = null;
  private cinematicActive = false;
  private cinematicTime = 0;
  private cinematicHooks: OpeningCinematicHooks | null = null;
  private cinematicWindFired = false;
  private cinematicPendFired = false;
  private lastCinematicPhase = -1;

  private galleryActive = false;
  private galleryTime = 0;
  private galleryHooks: GalleryHooks | null = null;
  private lastGalleryScene = -1;

  constructor(camera: THREE.PerspectiveCamera, domElement: HTMLElement) {
    this.camera = camera;
    this.controls = new OrbitControls(camera, domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.rotateSpeed = 0.72;
    this.controls.zoomSpeed = 0.85;
    this.controls.panSpeed = 0.65;
    this.controls.minDistance = 0.16;
    this.controls.maxDistance = 9.5;
    this.controls.maxPolarAngle = Math.PI * 0.56; // Never plunge underground below museum floor
    this.controls.minPolarAngle = 0.08;

    this.applyPoseImmediate(CAMERA_PRESETS.home);
  }

  public applyPoseImmediate(pose: CameraPose): void {
    this.cancelTween();
    this.camera.position.set(...pose.position);
    this.controls.target.set(...pose.target);
    this.controls.update();
  }

  public flyToPreset(preset: CameraPresetId, duration = 1.4): void {
    this.flyTo(CAMERA_PRESETS[preset], duration);
  }

  public flyTo(pose: CameraPose, duration = 1.35): void {
    this.cancelTween();
    const state = {
      px: this.camera.position.x,
      py: this.camera.position.y,
      pz: this.camera.position.z,
      tx: this.controls.target.x,
      ty: this.controls.target.y,
      tz: this.controls.target.z
    };
    this.activeTween = gsap.to(state, {
      px: pose.position[0],
      py: pose.position[1],
      pz: pose.position[2],
      tx: pose.target[0],
      ty: pose.target[1],
      tz: pose.target[2],
      duration,
      ease: 'power3.inOut',
      onUpdate: () => {
        this.camera.position.set(state.px, state.py, state.pz);
        this.controls.target.set(state.tx, state.ty, state.tz);
      }
    });
  }

  public focusOnSphere(center: THREE.Vector3, radius: number, duration = 1.15): void {
    const dir = new THREE.Vector3().subVectors(this.camera.position, this.controls.target);
    if (dir.lengthSq() < 1e-4) dir.set(0, 0.2, 1);
    dir.normalize();
    const dist = Math.max(0.26, Math.min(2.4, radius * 3.8));
    const newPos = center.clone().addScaledVector(dir, dist);
    if (newPos.y < 0.2) newPos.y = 0.2;
    this.flyTo(
      {
        position: [newPos.x, newPos.y, newPos.z],
        target: [center.x, center.y, center.z]
      },
      duration
    );
  }

  public cancelTween(): void {
    if (this.activeTween) {
      this.activeTween.kill();
      this.activeTween = null;
    }
  }

  // ===========================================================================
  // 20-SECOND OPENING CINEMATIC (Section 18 exact choreography)
  // ===========================================================================
  public startOpeningCinematic(hooks: OpeningCinematicHooks): void {
    this.stopGallery();
    this.cancelTween();
    this.cinematicActive = true;
    this.cinematicTime = 0;
    this.cinematicHooks = hooks;
    this.cinematicWindFired = false;
    this.cinematicPendFired = false;
    this.lastCinematicPhase = -1;
    this.controls.enabled = false;
  }

  public isOpeningCinematicActive(): boolean {
    return this.cinematicActive;
  }

  public skipOpeningCinematic(): void {
    if (!this.cinematicActive) return;
    this.cinematicActive = false;
    this.controls.enabled = true;
    this.flyToPreset('home', 1.1);
    this.cinematicHooks?.onComplete();
    this.cinematicHooks = null;
  }

  // ===========================================================================
  // AUTONOMOUS INFINITE GALLERY EXHIBITION MODE (Mode 08)
  // ===========================================================================
  public startGallery(hooks: GalleryHooks): void {
    this.cinematicActive = false;
    this.cancelTween();
    this.galleryActive = true;
    this.galleryTime = 0;
    this.galleryHooks = hooks;
    this.lastGalleryScene = -1;
    this.controls.enabled = true;
  }

  public stopGallery(): void {
    if (!this.galleryActive) return;
    this.galleryActive = false;
    this.galleryHooks?.onExplodeTarget(0);
    this.galleryHooks?.onAstronomyTarget(0);
    this.galleryHooks = null;
  }

  public isGalleryActive(): boolean {
    return this.galleryActive;
  }

  public update(deltaSec: number): void {
    if (this.cinematicActive) {
      this.stepOpeningCinematic(deltaSec);
      this.camera.lookAt(this.controls.target);
      return;
    }

    if (this.galleryActive) {
      this.stepGalleryMode(deltaSec);
      this.camera.lookAt(this.controls.target);
      return;
    }

    // Clamp target within reasonable exhibition bounds so camera is never trapped
    this.controls.target.y = Math.max(0.15, Math.min(3.5, this.controls.target.y));
    if (this.camera.position.y < 0.08) {
      this.camera.position.y = 0.08;
    }
    this.controls.update();
  }

  private stepOpeningCinematic(dt: number): void {
    this.cinematicTime += dt;
    const t = this.cinematicTime;

    const lerpPose = (a: CameraPose, b: CameraPose, u: number) => {
      const s = Math.max(0, Math.min(1, u));
      const e = s * s * (3 - 2 * s);
      this.camera.position.set(
        THREE.MathUtils.lerp(a.position[0], b.position[0], e),
        THREE.MathUtils.lerp(a.position[1], b.position[1], e),
        THREE.MathUtils.lerp(a.position[2], b.position[2], e)
      );
      this.controls.target.set(
        THREE.MathUtils.lerp(a.target[0], b.target[0], e),
        THREE.MathUtils.lerp(a.target[1], b.target[1], e),
        THREE.MathUtils.lerp(a.target[2], b.target[2], e)
      );
    };

    const setPhase = (idx: number, caption: string) => {
      if (this.lastCinematicPhase !== idx) {
        this.lastCinematicPhase = idx;
        this.cinematicHooks?.onPhaseChange(idx, caption);
      }
    };

    const pEsc0: CameraPose = { position: [0.06, C_Y + 0.14, -0.34], target: [0.036, C_Y + 0.13, -0.075] };
    const pEsc1: CameraPose = { position: [-0.02, C_Y + 0.15, -0.36], target: [0.036, C_Y + 0.13, -0.075] };
    const pWind: CameraPose = { position: [-0.34, C_Y - 0.14, -0.58], target: [-0.11, C_Y - 0.11, -0.075] };
    const pPend: CameraPose = { position: [0.36, C_Y - 0.25, -0.95], target: [0.0, C_Y - 0.22, -0.14] };
    const pGears: CameraPose = { position: [-0.42, C_Y + 0.18, -0.78], target: [0.0, C_Y + 0.03, -0.03] };
    const pLunar: CameraPose = { position: [-0.12, C_Y - 0.12, 0.54], target: [0.0, C_Y - 0.14, 0.07] };
    const pOrrery: CameraPose = { position: [0.58, C_Y + 0.92, 0.72], target: [0.0, C_Y + 0.62, 0.0] };
    const pHome = CAMERA_PRESETS.home;

    if (t < 3.0) {
      // 0–3s: Extreme close-up of stationary escape wheel
      setPhase(0, '04.17 — Deadbeat Escape Wheel');
      lerpPose(pEsc0, pEsc1, t / 3.0);
    } else if (t < 5.0) {
      // 3–5s: Winding mechanism engages
      setPhase(1, '04.03 — Mainspring Winding Ratchet');
      if (!this.cinematicWindFired) {
        this.cinematicWindFired = true;
        this.cinematicHooks?.onWindingEngage();
      }
      lerpPose(pEsc1, pWind, (t - 3.0) / 2.0);
    } else if (t < 8.0) {
      // 5–8s: Pendulum begins moving
      setPhase(2, '04.29 — Compensated Gridiron Pendulum');
      if (!this.cinematicPendFired) {
        this.cinematicPendFired = true;
        this.cinematicHooks?.onPendulumStart();
      }
      lerpPose(pWind, pPend, (t - 5.0) / 3.0);
    } else if (t < 11.0) {
      // 8–11s: Camera travels through interlocking gears
      setPhase(3, 'Assembly C — Interlocking Going Train');
      lerpPose(pPend, pGears, (t - 8.0) / 3.0);
    } else if (t < 14.0) {
      // 11–14s: Lunar mechanism comes into view
      setPhase(4, 'Assembly D — 3D Synodic Lunar Mechanism');
      lerpPose(pGears, pLunar, (t - 11.0) / 3.0);
    } else if (t < 17.0) {
      // 14–17s: Planetary system revealed
      setPhase(5, 'Assembly B — Articulated Planetary Orrery');
      lerpPose(pLunar, pOrrery, (t - 14.0) / 3.0);
    } else if (t < 20.0) {
      // 17–20s: Camera withdraws to reveal complete instrument + title
      setPhase(6, 'KRONOS — The Architecture of Time');
      lerpPose(pOrrery, pHome, (t - 17.0) / 3.0);
    } else {
      this.cinematicActive = false;
      this.controls.enabled = true;
      this.applyPoseImmediate(pHome);
      this.cinematicHooks?.onComplete();
      this.cinematicHooks = null;
    }
  }

  private stepGalleryMode(dt: number): void {
    this.galleryTime += dt;
    // 8 distinct cinematic shots (~11s each = 88s seamless evolving cycle with non-repeating phase drift)
    const shotDuration = 11.0;
    const totalCycle = shotDuration * 8;
    const cycleNum = Math.floor(this.galleryTime / totalCycle);
    const localT = this.galleryTime % totalCycle;
    const shotIdx = Math.floor(localT / shotDuration);
    const u = (localT % shotDuration) / shotDuration;
    const drift = cycleNum * 0.45; // Subtle azimuthal variation so cycles never look mechanically identical

    if (shotIdx !== this.lastGalleryScene) {
      this.lastGalleryScene = shotIdx;
      // Trigger choreographed exploded view on shot 4 and astronomy scale on shot 7
      this.galleryHooks?.onExplodeTarget(shotIdx === 4 ? 0.88 : 0);
      this.galleryHooks?.onAstronomyTarget(shotIdx === 7 ? 1.0 : 0);
    }

    switch (shotIdx) {
      case 0: {
        // Full frontal sculptural sweep
        const a = -0.35 + u * 0.7 + Math.sin(drift) * 0.1;
        this.camera.position.set(Math.sin(a) * 2.15, C_Y + 0.12 + u * 0.08, Math.cos(a) * 2.15);
        this.controls.target.set(0, C_Y + 0.08, 0);
        break;
      }
      case 1: {
        // Rear skeletonized mechanical movement reveal
        const a = Math.PI - 0.45 + u * 0.9;
        this.camera.position.set(Math.sin(a) * 1.65, C_Y + 0.04, Math.cos(a) * 1.65);
        this.controls.target.set(0, C_Y, -0.06);
        break;
      }
      case 2: {
        // Macro escapement photography
        this.camera.position.set(0.14 - u * 0.22, C_Y + 0.15, -0.42 - u * 0.06);
        this.controls.target.set(0.036, C_Y + 0.13, -0.074);
        break;
      }
      case 3: {
        // Planetary orrery flyover
        const a = u * Math.PI * 1.1 + drift;
        this.camera.position.set(Math.cos(a) * 0.85, C_Y + 0.92 - u * 0.12, Math.sin(a) * 0.85);
        this.controls.target.set(0, C_Y + 0.62, 0);
        break;
      }
      case 4: {
        // Slow choreographed Exploded View orbit
        const a = 0.55 + u * 0.85;
        this.camera.position.set(Math.sin(a) * 2.45, C_Y + 0.35, Math.cos(a) * 2.45);
        this.controls.target.set(0, C_Y + 0.1, 0);
        break;
      }
      case 5: {
        // 3D Lunar mechanism close-up
        this.camera.position.set(-0.18 + u * 0.36, C_Y - 0.12, 0.52);
        this.controls.target.set(0, C_Y - 0.135, 0.072);
        break;
      }
      case 6: {
        // Grazing brass specular gear-train tracking shot
        this.camera.position.set(0.55 - u * 0.95, C_Y - 0.08 + u * 0.28, -0.78);
        this.controls.target.set(0, C_Y, -0.04);
        break;
      }
      case 7: {
        // Dramatic expansion into Astronomical Scale
        const a = 0.2 + u * 0.9 + drift;
        this.camera.position.set(Math.sin(a) * 4.4, C_Y + 3.2, Math.cos(a) * 4.4);
        this.controls.target.set(0, C_Y + 0.65, 0);
        break;
      }
    }
  }

  public dispose(): void {
    this.cancelTween();
    this.controls.dispose();
  }
}
