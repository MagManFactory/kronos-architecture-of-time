import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/ibm-plex-sans/400.css';
import '@fontsource/ibm-plex-sans/500.css';
import '@fontsource/ibm-plex-sans/600.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import '@fontsource/ibm-plex-mono/600.css';
import './ui/styles.css';

import * as THREE from 'three';
import gsap from 'gsap';

import {
  OperatingMode,
  SimulationController,
  SignatureDemoId,
  TIME_SPEED_PRESETS
} from './simulation/SimulationController.ts';
import { MaterialLibrary } from './materials/MaterialLibrary.ts';
import { EnvironmentManager, ExhibitionTheme } from './environments/EnvironmentManager.ts';
import { KronosInstrument } from './rendering/KronosInstrument.ts';
import { DiagnosticsOverlay } from './diagnostics/DiagnosticsOverlay.ts';
import { CameraPresetId, CameraRig } from './cameras/CameraRig.ts';
import { SoundProfile, SpatialAudioEngine } from './audio/SpatialAudioEngine.ts';
import { InteractionController } from './interactions/InteractionController.ts';
import { KronosUI, QualityTier } from './ui/KronosUI.ts';
import { LanguageCode } from './education/i18n.ts';
import { AssemblyId } from './mechanics/types.ts';
import { LunarPresetId } from './mechanics/LunarDrive.ts';

const SUPPRESS_INTRO_KEY = 'kronos_suppress_intro_v1';

class KronosApplication {
  private canvasRoot: HTMLElement;
  private uiRoot: HTMLElement;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;

  private sim: SimulationController;
  private materials: MaterialLibrary;
  private env: EnvironmentManager;
  private instrument: KronosInstrument;
  private diagnostics: DiagnosticsOverlay;
  private cameraRig: CameraRig;
  private audio: SpatialAudioEngine;
  private interaction: InteractionController;
  private ui: KronosUI;

  private explodeTween: gsap.core.Tween | null = null;
  private xrayTween: gsap.core.Tween | null = null;
  private astroTween: gsap.core.Tween | null = null;

  private kioskEnabled = false;
  private kioskTimeoutSec = 90;
  private lastVisitorActivityMs = performance.now();
  private lastFrameMs = performance.now();
  private rafId = 0;
  private yieldTimerId: number | null = null;
  private isSoftwareRenderer = false;
  private avgRenderMs = 8;
  private autoDowngraded = false;

  constructor() {
    this.canvasRoot = document.getElementById('canvas-root')!;
    this.uiRoot = document.getElementById('ui-root')!;

    // 1. Initialize WebGL 2 Photorealistic Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false
    });

    // Detect software WebGL (SwiftShader / llvmpipe / ANGLE SwiftShader)
    try {
      const gl = this.renderer.getContext();
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      const rendererStr = [
        dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '',
        String(gl.getParameter(gl.RENDERER) || '')
      ].join(' ');
      this.isSoftwareRenderer = /swiftshader|llvmpipe|software|mesa offscreen|basic render/i.test(rendererStr);
    } catch {
      this.isSoftwareRenderer = false;
    }

    this.renderer.setPixelRatio(
      this.isSoftwareRenderer ? 0.75 : Math.min(window.devicePixelRatio || 1, 2)
    );
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = !this.isSoftwareRenderer;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.canvasRoot.appendChild(this.renderer.domElement);

    // WebGL context loss & restoration recovery (Section 17 Exhibition Reliability)
    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      cancelAnimationFrame(this.rafId);
    });
    this.renderer.domElement.addEventListener('webglcontextrestored', () => {
      this.lastFrameMs = performance.now();
      this.loop();
    });

    // 2. Scene & Camera
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      36,
      window.innerWidth / window.innerHeight,
      0.02,
      60
    );

    // 3. Core Engines
    this.sim = new SimulationController();
    this.materials = new MaterialLibrary();
    this.env = new EnvironmentManager(this.scene, this.renderer);
    this.instrument = new KronosInstrument(this.sim.gearTrain, this.materials);
    this.scene.add(this.instrument.root);

    this.diagnostics = new DiagnosticsOverlay(this.sim.gearTrain);
    this.scene.add(this.diagnostics.group);

    this.cameraRig = new CameraRig(this.camera, this.renderer.domElement);
    this.audio = new SpatialAudioEngine();

    // 4. Dieter Rams UI
    this.ui = new KronosUI(this.uiRoot, this.sim, this.instrument, {
      setMode: (mode) => this.setOperatingMode(mode),
      setTheme: (theme) => this.setTheme(theme),
      setSoundProfile: (p) => this.setSoundProfile(p),
      toggleMute: () => this.audio.toggleMute(),
      setQuality: (q) => this.setQuality(q),
      setExplodeTarget: (val, animated = false) => this.animateExplode(val, animated ? 8.0 : 0.2),
      setXRayValue: (val) => this.animateXRay(val, 0.2),
      setAstronomyTarget: (val) => this.animateAstronomy(val, 1.8),
      toggleHeliocentric: () => {
        this.instrument.setHeliocentric(!this.instrument.isHeliocentric());
      },
      isolateAssembly: (a: AssemblyId | 'all') => this.instrument.setIsolatedAssembly(a),
      flyToPreset: (p: CameraPresetId) => this.cameraRig.flyToPreset(p),
      startDemo: (demo) => this.startSignatureDemo(demo),
      jumpCalendarPreset: (iso) => {
        this.sim.setUtcMs(Date.parse(iso));
        this.sim.setSpeedMultiplier(1);
        this.sim.setPaused(false);
        this.cameraRig.flyToPreset('calendar', 1.2);
        this.audio.playMechanicalClick(1420);
      },
      jumpAccumulatedYears: (yrs) => {
        this.sim.jumpAccumulatedErrorYears(yrs);
        this.audio.playMechanicalClick(1120);
      },
      windMainspring: () => {
        this.sim.windClock(0.2);
        this.instrument.spinWindingCrown(Math.PI * 0.75);
        this.audio.playWindingRatchet(5);
      },
      togglePendulum: () => {
        this.sim.pendulum.setRunning(!this.sim.pendulum.isRunning());
        this.audio.playMechanicalClick(980);
      },
      setPendulumLength: (m) => {
        this.sim.pendulum.setLength(m);
      },
      setLunarPreset: (preset: LunarPresetId) => {
        this.sim.setLunarPreset(preset);
        this.instrument.rebuildGearMeshes();
        this.diagnostics.rebuild();
        this.audio.playMechanicalClick(1500);
      },
      setToothOverride: (gearId, teeth) => {
        this.sim.gearTrain.setToothOverride(gearId, teeth);
        this.instrument.rebuildGearMeshes();
        this.diagnostics.rebuild();
        this.audio.playMechanicalClick(1620);
      },
      resetWatchmaker: () => {
        this.sim.resetWatchmaker();
        this.instrument.rebuildGearMeshes();
        this.diagnostics.rebuild();
        this.audio.playWindingRatchet(4);
      },
      scrubCrownDelta: (deltaSec, visualAngleRad) => {
        this.sim.stepTimeSeconds(deltaSec);
        this.instrument.spinWindingCrown(visualAngleRad);
      },
      toggleFullscreen: () => this.toggleFullscreen(),
      toggleDiagnostics: () => this.toggleDiagnostics(),
      skipIntro: (suppress) => {
        if (suppress) {
          try {
            localStorage.setItem(SUPPRESS_INTRO_KEY, '1');
          } catch {
            // ignore storage restrictions
          }
        }
        this.cameraRig.skipOpeningCinematic();
      },
      replayIntro: () => this.startOpeningCinematic(),
      setLanguage: (lang: LanguageCode) => this.ui.setLanguage(lang),
      requestGeoLocation: () => this.requestBrowserGeolocation(),
      setInstitutionName: (name) => this.ui.setInstitutionName(name),
      setKioskSettings: (enabled, timeoutSec, lockKeys) => {
        this.kioskEnabled = enabled;
        this.kioskTimeoutSec = timeoutSec;
        this.interaction.setKeyboardLocked(lockKeys);
        this.ui.setKioskState(enabled, timeoutSec, lockKeys);
        if (enabled) this.setOperatingMode('gallery');
      }
    });

    // 5. Interaction & Shortcuts
    this.interaction = new InteractionController(
      this.renderer.domElement,
      this.camera,
      this.instrument,
      this.cameraRig,
      {
        onSelectPart: (partId) => {
          this.instrument.setSelectedPart(partId);
          this.ui.setSelectedPart(partId ? this.instrument.getPart(partId) ?? null : null);
          if (partId) this.audio.playMechanicalClick(1480);
        },
        onUserActivity: () => this.onVisitorInteraction(),
        onKeyCommand: (key) => this.handleKeyCommand(key)
      }
    );

    window.addEventListener('resize', () => this.onResize());
    window.addEventListener('pointerdown', () => {
      this.audio.unlock();
      this.ui.noteActivity();
    });
    window.addEventListener('pointermove', () => this.ui.noteActivity(), { passive: true });

    // 6. Parse Museum / Exhibition URL parameters
    const shouldPlayIntro = this.applyUrlConfiguration();
    if (shouldPlayIntro) {
      this.startOpeningCinematic();
    }

    // 7. Start 60 FPS Render Loop
    this.lastFrameMs = performance.now();
    this.loop();
  }

  private applyUrlConfiguration(): boolean {
    const params = new URLSearchParams(window.location.search);
    const mode = params.get('mode');
    const theme = params.get('theme') as ExhibitionTheme | null;
    const audio = params.get('audio');
    const quality = params.get('quality') as QualityTier | null;
    const lang = params.get('language') as LanguageCode | null;
    const institution = params.get('institution');
    const skipIntroParam = params.get('skipIntro');

    if (theme === 'white' || theme === 'midnight' || theme === 'atelier') {
      this.setTheme(theme);
    }
    if (audio === 'off' || audio === 'silent') {
      this.setSoundProfile('silent');
    } else if (audio === 'chimes' || audio === 'atmospheric' || audio === 'mechanical') {
      this.setSoundProfile(audio);
    }
    if (quality === 'low' || quality === 'medium' || quality === 'high' || quality === 'exhibition') {
      this.setQuality(quality);
    }
    if (lang === 'en' || lang === 'fr' || lang === 'de') {
      this.ui.setLanguage(lang);
    }
    if (institution) {
      this.ui.setInstitutionName(institution);
    }

    if (mode === 'kiosk') {
      this.kioskEnabled = true;
      this.kioskTimeoutSec = 60;
      this.interaction.setKeyboardLocked(true);
      this.ui.setKioskState(true, 60, true);
      this.setOperatingMode('gallery');
      return false;
    }

    if (mode === 'gallery') {
      this.setOperatingMode('gallery');
      return false;
    }

    if (
      mode === 'live' ||
      mode === 'explore' ||
      mode === 'explode' ||
      mode === 'timemachine' ||
      mode === 'xray' ||
      mode === 'astronomy' ||
      mode === 'watchmaker'
    ) {
      this.setOperatingMode(mode);
      return false;
    }

    let suppressed = false;
    try {
      suppressed = localStorage.getItem(SUPPRESS_INTRO_KEY) === '1';
    } catch {
      suppressed = false;
    }

    return skipIntroParam !== '1' && !suppressed;
  }

  private startOpeningCinematic(): void {
    this.ui.setOpeningCinematicVisible(true);
    this.sim.setPaused(true);
    this.sim.pendulum.setRunning(false);

    this.cameraRig.startOpeningCinematic({
      onPhaseChange: (idx, caption) => this.ui.updateCinematicPhase(idx, caption),
      onWindingEngage: () => {
        this.instrument.spinWindingCrown(Math.PI * 2);
        this.audio.playWindingRatchet(6);
      },
      onPendulumStart: () => {
        this.sim.setPaused(false);
        this.sim.pendulum.setRunning(true);
      },
      onComplete: () => {
        this.ui.setOpeningCinematicVisible(false);
        this.sim.syncToRealTime();
        this.ui.noteActivity();
      }
    });
  }

  private onVisitorInteraction(): void {
    this.lastVisitorActivityMs = performance.now();
    this.ui.noteActivity();
    if (this.cameraRig.isGalleryActive()) {
      this.cameraRig.stopGallery();
      this.setOperatingMode('explore');
    }
  }

  private setOperatingMode(mode: OperatingMode): void {
    if (this.cameraRig.isOpeningCinematicActive()) {
      this.cameraRig.skipOpeningCinematic();
    }
    if (mode !== 'gallery' && this.cameraRig.isGalleryActive()) {
      this.cameraRig.stopGallery();
    }

    this.sim.setOperatingMode(mode);
    this.instrument.setIsolatedAssembly('all');

    // Reset mode-specific transitions cleanly unless entering that mode
    if (mode !== 'explode' && this.sim.explodeFactor > 0.01) {
      this.animateExplode(0, 0.9);
    }
    if (mode !== 'xray' && this.sim.xrayFactor > 0.01) {
      this.animateXRay(0, 0.8);
    }
    if (mode !== 'astronomy' && (this.sim.astronomyBlend > 0.01 || document.body.dataset.astro === 'true')) {
      this.animateAstronomy(0, 0.9);
    }

    switch (mode) {
      case 'live':
        this.cameraRig.flyToPreset('home', 1.4);
        break;
      case 'explore':
        this.cameraRig.flyToPreset('front', 1.2);
        break;
      case 'explode':
        this.animateExplode(1.0, 8.0);
        this.cameraRig.flyToPreset('explode', 2.4);
        break;
      case 'timemachine':
        this.cameraRig.flyToPreset('front', 1.2);
        break;
      case 'xray':
        this.animateXRay(0.86, 1.2);
        this.cameraRig.flyToPreset('rear', 1.5);
        break;
      case 'astronomy':
        this.animateAstronomy(1.0, 2.0);
        this.cameraRig.flyToPreset('astronomy', 2.0);
        break;
      case 'watchmaker':
        this.cameraRig.flyToPreset('watchmaker', 1.5);
        break;
      case 'gallery':
        this.ui.closePopovers();
        this.instrument.setSelectedPart(null);
        this.cameraRig.startGallery({
          onExplodeTarget: (target) => this.animateExplode(target, 4.5),
          onAstronomyTarget: (target) => this.animateAstronomy(target, 2.5)
        });
        break;
    }
  }

  private startSignatureDemo(demo: SignatureDemoId): void {
    if (this.cameraRig.isGalleryActive()) this.cameraRig.stopGallery();
    this.sim.startDemo(demo);

    if (demo === 'one-second') {
      this.animateXRay(0.65, 0.8);
      this.cameraRig.flyToPreset('escapement', 1.3);
    } else if (demo === 'human-lifetime') {
      this.animateAstronomy(0, 1.0);
      this.cameraRig.flyToPreset('orrery', 1.4);
    } else if (demo === 'accumulated-error') {
      this.sim.jumpAccumulatedErrorYears(100);
      this.cameraRig.flyToPreset('lunar', 1.4);
    } else if (demo === 'clock-stops') {
      this.cameraRig.flyToPreset('rear', 1.4);
    } else if (demo === 'reverse-universe') {
      this.cameraRig.flyToPreset('home', 1.3);
    } else {
      this.animateXRay(0, 0.8);
    }
  }

  private animateExplode(target: number, durationSec: number): void {
    const clamped = Math.max(0, Math.min(1, target));
    const expanding = clamped > this.sim.explodeFactor;
    if (durationSec > 1.0) this.audio.playDisassemblyCue(expanding);
    this.explodeTween?.kill();
    this.explodeTween = gsap.to(this.sim, {
      explodeFactor: clamped,
      duration: durationSec,
      ease: 'power2.inOut'
    });
  }

  private animateXRay(target: number, durationSec: number): void {
    const clamped = Math.max(0, Math.min(1, target));
    this.xrayTween?.kill();
    this.xrayTween = gsap.to(this.sim, {
      xrayFactor: clamped,
      duration: durationSec,
      ease: 'power2.inOut'
    });
  }

  private animateAstronomy(target: number, durationSec: number): void {
    const clamped = Math.max(0, Math.min(1, target));
    document.body.dataset.astro = clamped > 0.5 ? 'true' : 'false';
    this.astroTween?.kill();
    this.astroTween = gsap.to(this.sim, {
      astronomyBlend: clamped,
      duration: durationSec,
      ease: 'power2.inOut',
      onUpdate: () => {
        this.env.setTheme(this.env.getTheme(), this.sim.astronomyBlend);
      },
      onComplete: () => {
        document.body.dataset.astro = this.sim.astronomyBlend > 0.5 ? 'true' : 'false';
        this.env.setTheme(this.env.getTheme(), this.sim.astronomyBlend);
      }
    });
  }

  private setTheme(theme: ExhibitionTheme): void {
    this.env.setTheme(theme, this.sim.astronomyBlend);
    this.ui.setThemeState(theme);
  }

  private setSoundProfile(profile: SoundProfile): void {
    this.audio.setProfile(profile);
    this.ui.setSoundProfileState(profile);
  }

  private setQuality(tier: QualityTier): void {
    this.ui.setQualityState(tier);
    const dpr = window.devicePixelRatio || 1;
    switch (tier) {
      case 'low':
        this.renderer.setPixelRatio(Math.min(dpr, 1.0));
        this.env.setShadowQuality(512, false);
        break;
      case 'medium':
        this.renderer.setPixelRatio(Math.min(dpr, 1.5));
        this.env.setShadowQuality(1024, true);
        break;
      case 'high':
        this.renderer.setPixelRatio(Math.min(dpr, 2.0));
        this.env.setShadowQuality(2048, true);
        break;
      case 'exhibition':
        this.renderer.setPixelRatio(Math.min(dpr, 2.5));
        this.env.setShadowQuality(4096, true);
        break;
    }
  }

  private toggleDiagnostics(): void {
    const open = this.diagnostics.toggle();
    this.ui.setDiagnosticsOpen(open);
  }

  private toggleFullscreen(): void {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.();
    } else {
      void document.exitFullscreen?.();
    }
  }

  private requestBrowserGeolocation(): void {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        this.sim.setLocation({
          name: `${pos.coords.latitude.toFixed(2)}°N, ${pos.coords.longitude.toFixed(2)}°E`,
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude
        });
      },
      () => {
        // User declined or unavailable; silently keep current city
      }
    );
  }

  private handleKeyCommand(key: string): void {
    if (key === 'ADMIN') {
      this.ui.openAdminPanel();
      return;
    }
    const lower = key.toLowerCase();
    switch (lower) {
      case 'f':
        this.toggleFullscreen();
        break;
      case 'escape':
        if (this.cameraRig.isOpeningCinematicActive()) {
          this.cameraRig.skipOpeningCinematic();
        } else {
          this.instrument.setSelectedPart(null);
          this.ui.closePopovers();
          if (this.sim.getActiveDemo() !== 'none') this.startSignatureDemo('none');
        }
        break;
      case 'space':
        this.sim.togglePause();
        break;
      case 'e':
        if (this.sim.getOperatingMode() === 'explode') {
          this.animateExplode(this.sim.explodeFactor > 0.5 ? 0 : 1, 8.0);
        } else {
          this.setOperatingMode('explode');
        }
        break;
      case 'x':
        this.setOperatingMode(this.sim.getOperatingMode() === 'xray' ? 'live' : 'xray');
        break;
      case 't':
        this.setOperatingMode('timemachine');
        break;
      case 'a':
        this.setOperatingMode(this.sim.getOperatingMode() === 'astronomy' ? 'live' : 'astronomy');
        break;
      case 'w':
        this.setOperatingMode('watchmaker');
        break;
      case 'g':
        this.setOperatingMode('gallery');
        break;
      case 'r':
        this.setOperatingMode('live');
        this.sim.syncToRealTime();
        break;
      case 'h':
        this.ui.toggleChromeVisibility();
        break;
      case 'm':
        this.audio.toggleMute();
        break;
      case 'd':
        this.toggleDiagnostics();
        break;
      case '1':
        this.setTheme('white');
        break;
      case '2':
        this.setTheme('midnight');
        break;
      case '3':
        this.setTheme('atelier');
        break;
      case '0':
        this.cameraRig.flyToPreset('home', 1.2);
        break;
      case '+':
      case '=': {
        const cur = Math.abs(this.sim.getSpeedMultiplier());
        const idx = TIME_SPEED_PRESETS.findIndex((p) => p.multiplier > cur);
        const next = TIME_SPEED_PRESETS[idx === -1 ? TIME_SPEED_PRESETS.length - 1 : idx].multiplier;
        this.sim.setSpeedMultiplier(next * (this.sim.getSpeedMultiplier() < 0 ? -1 : 1));
        break;
      }
      case '-':
      case '_': {
        const cur = Math.abs(this.sim.getSpeedMultiplier());
        const smaller = TIME_SPEED_PRESETS.filter((p) => p.multiplier < cur);
        const prev = smaller.length > 0 ? smaller[smaller.length - 1].multiplier : 1;
        this.sim.setSpeedMultiplier(prev * (this.sim.getSpeedMultiplier() < 0 ? -1 : 1));
        break;
      }
      case 'arrowright':
        this.sim.stepTimeSeconds(Math.max(3600, Math.abs(this.sim.getSpeedMultiplier()) * 10));
        this.audio.playMechanicalClick(1360);
        break;
      case 'arrowleft':
        this.sim.stepTimeSeconds(-Math.max(3600, Math.abs(this.sim.getSpeedMultiplier()) * 10));
        this.audio.playMechanicalClick(1160);
        break;
    }
  }

  private onResize(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private scheduleNextFrame(renderMs: number): void {
    // On hardware GPUs (renderMs < 24ms), run at full native 60-120Hz requestAnimationFrame.
    // On CPU software WebGL or overloaded devices, yield cleanly between frames so browser
    // input, DOM updates, and compositor screenshots stay 100% responsive.
    if (this.isSoftwareRenderer || renderMs > 40) {
      const pauseMs = Math.max(80, Math.min(260, Math.round(renderMs * 1.4)));
      if (this.yieldTimerId !== null) window.clearTimeout(this.yieldTimerId);
      this.yieldTimerId = window.setTimeout(() => {
        this.yieldTimerId = null;
        this.rafId = requestAnimationFrame(this.loop);
      }, pauseMs);
    } else {
      this.rafId = requestAnimationFrame(this.loop);
    }
  }

  private loop = (): void => {
    const now = performance.now();
    const dt = Math.min(0.1, (now - this.lastFrameMs) / 1000);
    this.lastFrameMs = now;

    // Museum Kiosk inactivity reset back to autonomous Gallery Mode
    if (
      this.kioskEnabled &&
      !this.cameraRig.isGalleryActive() &&
      (now - this.lastVisitorActivityMs) / 1000 > this.kioskTimeoutSec
    ) {
      this.sim.syncToRealTime();
      this.setOperatingMode('gallery');
    }

    // 1. Step pure mechanical + astronomical simulation
    const frame = this.sim.step(dt);

    // 2. Update 3D Instrument Assemblies
    this.instrument.update(frame, dt);

    // 3. Step Camera Rig (Orbit, GSAP, Cinematic, or Gallery)
    this.cameraRig.update(dt);

    // 4. Spatial Audio Events
    this.audio.updateSpatialContext(this.camera, frame.explodeFactor);
    if (frame.beatTriggered) {
      this.audio.playEscapementBeat(frame.pendulum.beatParity);
    }
    if (frame.midnightTriggered && Math.abs(frame.speedMultiplier) < 86400) {
      this.audio.playMechanicalClick(920);
    }
    this.audio.checkAndPlayChimes(new Date(frame.universeUtcMs), frame.speedMultiplier);

    // 5. Update Dieter Rams Telemetry & Drawers
    this.ui.update(frame);

    // 6. Render WebGL 2 Frame & measure duration for automatic quality adaptation
    const r0 = performance.now();
    this.renderer.render(this.scene, this.camera);
    const renderMs = performance.now() - r0;
    this.avgRenderMs = this.avgRenderMs * 0.8 + renderMs * 0.2;

    if (!this.autoDowngraded && this.avgRenderMs > 55) {
      this.autoDowngraded = true;
      this.renderer.setPixelRatio(0.75);
      this.env.setShadowQuality(512, false);
    }

    this.scheduleNextFrame(renderMs);
  };
}

// Mount KRONOS when DOM is ready
window.addEventListener('DOMContentLoaded', () => {
  new KronosApplication();
});
