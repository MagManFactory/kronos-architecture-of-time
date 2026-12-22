import {
  OperatingMode,
  SimulationController,
  SimulationFrame,
  SignatureDemoId,
  TIME_SPEED_PRESETS
} from '../simulation/SimulationController.ts';
import {
  computeHumanLifetime,
  PLANET_CATALOG,
  PRESET_LOCATIONS
} from '../astronomy/AstronomyEngine.ts';
import { CALENDAR_TRANSITION_PRESETS } from '../mechanics/Calendar.ts';
import { LUNAR_PRESETS, LunarPresetId } from '../mechanics/LunarDrive.ts';
import { AssemblyId } from '../mechanics/types.ts';
import { InspectablePart, KronosInstrument } from '../rendering/KronosInstrument.ts';
import { ExhibitionTheme } from '../environments/EnvironmentManager.ts';
import { SoundProfile } from '../audio/SpatialAudioEngine.ts';
import { LanguageCode, LOCALES } from '../education/i18n.ts';
import { CameraPresetId } from '../cameras/CameraRig.ts';

export type QualityTier = 'low' | 'medium' | 'high' | 'exhibition';

export interface KronosAppActions {
  setMode: (mode: OperatingMode) => void;
  setTheme: (theme: ExhibitionTheme) => void;
  setSoundProfile: (profile: SoundProfile) => void;
  toggleMute: () => void;
  setQuality: (q: QualityTier) => void;
  setExplodeTarget: (value: number, animated?: boolean) => void;
  setXRayValue: (value: number) => void;
  setAstronomyTarget: (value: number) => void;
  toggleHeliocentric: () => void;
  isolateAssembly: (assembly: AssemblyId | 'all') => void;
  flyToPreset: (preset: CameraPresetId) => void;
  startDemo: (demo: SignatureDemoId) => void;
  jumpCalendarPreset: (isoDate: string) => void;
  jumpAccumulatedYears: (years: number) => void;
  windMainspring: () => void;
  togglePendulum: () => void;
  setPendulumLength: (meters: number) => void;
  setLunarPreset: (preset: LunarPresetId) => void;
  setToothOverride: (gearId: string, teeth: number | null) => void;
  resetWatchmaker: () => void;
  scrubCrownDelta: (deltaSec: number, visualAngleRad: number) => void;
  toggleFullscreen: () => void;
  toggleDiagnostics: () => void;
  skipIntro: (suppressFuture: boolean) => void;
  replayIntro: () => void;
  setLanguage: (lang: LanguageCode) => void;
  requestGeoLocation: () => void;
  setInstitutionName: (name: string) => void;
  setKioskSettings: (enabled: boolean, timeoutSec: number, lockKeys: boolean) => void;
}

/**
 * Restrained Dieter Rams Scientific Instrument Interface for KRONOS.
 * Gives 85–90% of the viewport to the 3D astronomical instrument; fades cleanly after 5s of inactivity.
 */
export class KronosUI {
  private root: HTMLElement;
  private sim: SimulationController;
  private instrument: KronosInstrument;
  private actions: KronosAppActions;

  private lang: LanguageCode = 'en';
  private quality: QualityTier = 'high';
  private theme: ExhibitionTheme = 'white';
  private soundProfile: SoundProfile = 'mechanical';
  private institutionName = '';
  private kioskMode = false;
  private kioskTimeoutSec = 90;
  private kioskLockKeys = false;
  private uiHidden = false;
  private lastActivityTime = performance.now();
  private activeSidePanel: 'none' | 'experiences' | 'settings' | 'info' | 'admin' = 'none';
  private inspectTab: 'discover' | 'understand' | 'investigate' = 'discover';
  private selectedPartId: string | null = null;
  private diagOpen = false;
  private titleClickCount = 0;
  private titleClickTimer: number | null = null;
  private birthDateValue = '1990-06-15';

  // Cached DOM nodes for 60 FPS lightweight updates without DOM thrashing
  private timeEl!: HTMLElement;
  private dateEl!: HTMLElement;
  private metaEl!: HTMLElement;
  private modeBtns: Map<OperatingMode, HTMLButtonElement> = new Map();
  private drawerEl!: HTMLElement;
  private inspectorEl!: HTMLElement;
  private sidePanelEl!: HTMLElement;
  private diagPanelEl!: HTMLElement;
  private demoBannerEl!: HTMLElement;
  private cinemaEl!: HTMLElement;
  private cinemaCaptionEl!: HTMLElement;
  private cinemaTitleEl!: HTMLElement;
  private kioskPromptEl!: HTMLElement;
  private institutionEl!: HTMLElement;
  private subtitleEl!: HTMLElement;

  private lastDrawerSignature = '';
  private lastUiTickMs = 0;
  private warmupFrames = 0;

  constructor(
    root: HTMLElement,
    sim: SimulationController,
    instrument: KronosInstrument,
    actions: KronosAppActions
  ) {
    this.root = root;
    this.sim = sim;
    this.instrument = instrument;
    this.actions = actions;
    this.renderShell();
  }

  private renderShell(): void {
    const t = LOCALES[this.lang];

    this.root.innerHTML = `
      <div class="top-left kronos-chrome" id="kronos-brand">
        <div class="brand-title">KRONOS</div>
        <div class="brand-sub" id="kronos-subtitle">${t.subtitle}</div>
        <div class="brand-institution" id="kronos-institution"></div>
      </div>

      <div class="top-right kronos-chrome">
        <div class="readout-time mono" id="kronos-time">--:--:--</div>
        <div class="readout-date mono" id="kronos-date">----</div>
        <div class="readout-meta mono" id="kronos-meta"></div>
      </div>

      <div class="demo-banner kronos-chrome" id="kronos-demo-banner"></div>
      <div class="inspector-card kronos-chrome" id="kronos-inspector"></div>
      <div class="side-panel kronos-chrome" id="kronos-side-panel"></div>
      <div class="diag-panel kronos-chrome mono" id="kronos-diag-panel"></div>
      <div class="mode-drawer kronos-chrome" id="kronos-drawer"></div>

      <nav class="bottom-center kronos-chrome" aria-label="Operating Modes" id="kronos-toolbar">
        <button class="mode-btn active" data-mode="live"><span class="mode-num">01</span>${t.modes.live}</button>
        <button class="mode-btn" data-mode="explore"><span class="mode-num">02</span>${t.modes.explore}</button>
        <button class="mode-btn" data-mode="explode"><span class="mode-num">03</span>${t.modes.explode}</button>
        <button class="mode-btn" data-mode="timemachine"><span class="mode-num">04</span>${t.modes.timemachine}</button>
        <button class="mode-btn" data-mode="xray"><span class="mode-num">05</span>${t.modes.xray}</button>
        <button class="mode-btn" data-mode="astronomy"><span class="mode-num">06</span>${t.modes.astronomy}</button>
        <button class="mode-btn" data-mode="watchmaker"><span class="mode-num">07</span>${t.modes.watchmaker}</button>
        <button class="mode-btn" data-mode="gallery"><span class="mode-num">08</span>${t.modes.gallery}</button>
        <span class="toolbar-sep"></span>
        <button class="mode-btn" id="btn-experiences">${t.demosTitle}</button>
      </nav>

      <div class="bottom-right kronos-chrome" aria-label="Instrument Controls">
        <button class="icon-btn" id="btn-sound" title="Sound Profile (M)">
          <svg viewBox="0 0 24 24"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a9 9 0 0 1 0 14"/></svg>
        </button>
        <button class="icon-btn" id="btn-settings" title="Settings & Environments (1 / 2 / 3)">
          <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
        </button>
        <button class="icon-btn" id="btn-info" title="Shortcuts & Instrument Specs">
          <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
        </button>
        <button class="icon-btn" id="btn-fullscreen" title="Fullscreen (F)">
          <svg viewBox="0 0 24 24"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>
        </button>
      </div>

      <div class="cinema-overlay" id="kronos-cinema">
        <div class="cinema-caption" id="cinema-caption">04.17 — Deadbeat Escape Wheel</div>
        <div class="cinema-center-title" id="cinema-title">
          <h1>KRONOS</h1>
          <p>${t.subtitle}</p>
        </div>
        <div class="cinema-controls">
          <label class="cinema-check">
            <input type="checkbox" id="cinema-suppress" />
            <span>${t.suppressIntro}</span>
          </label>
          <button class="ctrl-btn" id="cinema-skip">${t.skipIntro}</button>
        </div>
      </div>

      <div class="kiosk-prompt" id="kronos-kiosk-prompt">${t.touchToExplore}</div>
    `;

    this.timeEl = this.root.querySelector('#kronos-time')!;
    this.dateEl = this.root.querySelector('#kronos-date')!;
    this.metaEl = this.root.querySelector('#kronos-meta')!;
    this.drawerEl = this.root.querySelector('#kronos-drawer')!;
    this.inspectorEl = this.root.querySelector('#kronos-inspector')!;
    this.sidePanelEl = this.root.querySelector('#kronos-side-panel')!;
    this.diagPanelEl = this.root.querySelector('#kronos-diag-panel')!;
    this.demoBannerEl = this.root.querySelector('#kronos-demo-banner')!;
    this.cinemaEl = this.root.querySelector('#kronos-cinema')!;
    this.cinemaCaptionEl = this.root.querySelector('#cinema-caption')!;
    this.cinemaTitleEl = this.root.querySelector('#cinema-title')!;
    this.kioskPromptEl = this.root.querySelector('#kronos-kiosk-prompt')!;
    this.institutionEl = this.root.querySelector('#kronos-institution')!;
    this.subtitleEl = this.root.querySelector('#kronos-subtitle')!;

    this.modeBtns.clear();
    this.root.querySelectorAll<HTMLButtonElement>('#kronos-toolbar .mode-btn[data-mode]').forEach((btn) => {
      const m = btn.dataset.mode as OperatingMode;
      this.modeBtns.set(m, btn);
      btn.addEventListener('click', () => {
        this.noteActivity();
        this.actions.setMode(m);
      });
    });

    this.root.querySelector('#btn-experiences')?.addEventListener('click', () => {
      this.noteActivity();
      this.toggleSidePanel('experiences');
    });
    this.root.querySelector('#btn-sound')?.addEventListener('click', () => {
      this.noteActivity();
      const order: SoundProfile[] = ['mechanical', 'chimes', 'atmospheric', 'silent'];
      const next = order[(order.indexOf(this.soundProfile) + 1) % order.length];
      this.soundProfile = next;
      this.actions.setSoundProfile(next);
      this.syncUtilityIcons();
    });
    this.root.querySelector('#btn-settings')?.addEventListener('click', () => {
      this.noteActivity();
      this.toggleSidePanel('settings');
    });
    this.root.querySelector('#btn-info')?.addEventListener('click', () => {
      this.noteActivity();
      this.toggleSidePanel('info');
    });
    this.root.querySelector('#btn-fullscreen')?.addEventListener('click', () => {
      this.noteActivity();
      this.actions.toggleFullscreen();
    });

    // Triple-click title opens Hidden Administrative Kiosk Settings
    this.root.querySelector('#kronos-brand')?.addEventListener('click', () => {
      this.titleClickCount++;
      if (this.titleClickTimer) window.clearTimeout(this.titleClickTimer);
      if (this.titleClickCount >= 3) {
        this.titleClickCount = 0;
        this.toggleSidePanel('admin');
      } else {
        this.titleClickTimer = window.setTimeout(() => {
          this.titleClickCount = 0;
        }, 600);
      }
    });

    this.root.querySelector('#cinema-skip')?.addEventListener('click', () => {
      const suppress = (this.root.querySelector('#cinema-suppress') as HTMLInputElement)?.checked ?? false;
      this.actions.skipIntro(suppress);
    });

    this.syncUtilityIcons();
  }

  public setLanguage(lang: LanguageCode): void {
    this.lang = lang;
    const t = LOCALES[lang];
    this.subtitleEl.textContent = t.subtitle;
    this.kioskPromptEl.textContent = t.touchToExplore;
    this.modeBtns.forEach((btn, mode) => {
      const num = btn.querySelector('.mode-num')?.outerHTML ?? '';
      btn.innerHTML = `${num}${t.modes[mode]}`;
    });
    const expBtn = this.root.querySelector('#btn-experiences');
    if (expBtn) expBtn.textContent = t.demosTitle;
    this.lastDrawerSignature = '';
    if (this.activeSidePanel !== 'none') this.renderSidePanel();
  }

  public setThemeState(theme: ExhibitionTheme): void {
    this.theme = theme;
    if (this.activeSidePanel === 'settings') this.renderSidePanel();
  }

  public setQualityState(q: QualityTier): void {
    this.quality = q;
    if (this.activeSidePanel === 'settings') this.renderSidePanel();
  }

  public setSoundProfileState(profile: SoundProfile): void {
    this.soundProfile = profile;
    this.syncUtilityIcons();
    if (this.activeSidePanel === 'settings') this.renderSidePanel();
  }

  public setInstitutionName(name: string): void {
    this.institutionName = name;
    this.institutionEl.textContent = name ? `${name} · Core Loop Studio` : '';
  }

  public setKioskState(enabled: boolean, timeoutSec: number, lockKeys: boolean): void {
    this.kioskMode = enabled;
    this.kioskTimeoutSec = timeoutSec;
    this.kioskLockKeys = lockKeys;
  }

  public noteActivity(): void {
    this.lastActivityTime = performance.now();
    if (this.uiHidden) {
      this.uiHidden = false;
      this.root.classList.remove('ui-hidden');
    }
  }

  public toggleChromeVisibility(): void {
    this.uiHidden = !this.uiHidden;
    this.root.classList.toggle('ui-hidden', this.uiHidden);
  }

  public openAdminPanel(): void {
    this.noteActivity();
    this.toggleSidePanel('admin');
  }

  public setOpeningCinematicVisible(active: boolean): void {
    this.cinemaEl.classList.toggle('active', active);
    this.root.classList.toggle('ui-hidden', active);
  }

  public updateCinematicPhase(phaseIdx: number, caption: string): void {
    this.cinemaCaptionEl.textContent = caption;
    this.cinemaTitleEl.classList.toggle('visible', phaseIdx >= 6);
  }

  public setSelectedPart(part: InspectablePart | null): void {
    this.selectedPartId = part?.id ?? null;
    if (!part) {
      this.inspectorEl.classList.remove('open');
      return;
    }
    this.noteActivity();
    this.renderInspector(part);
  }

  public setDiagnosticsOpen(open: boolean): void {
    this.diagOpen = open;
    this.diagPanelEl.classList.toggle('open', open);
    if (open) {
      this.noteActivity();
      this.renderDiagnostics();
    }
  }

  public closePopovers(): void {
    this.activeSidePanel = 'none';
    this.sidePanelEl.classList.remove('open');
    this.inspectorEl.classList.remove('open');
  }

  private toggleSidePanel(panel: 'experiences' | 'settings' | 'info' | 'admin'): void {
    if (this.activeSidePanel === panel) {
      this.activeSidePanel = 'none';
      this.sidePanelEl.classList.remove('open');
      return;
    }
    this.activeSidePanel = panel;
    this.sidePanelEl.classList.add('open');
    this.renderSidePanel();
  }

  private syncUtilityIcons(): void {
    const soundBtn = this.root.querySelector('#btn-sound');
    if (soundBtn) {
      soundBtn.classList.toggle('active', this.soundProfile !== 'silent');
      soundBtn.setAttribute('title', `Sound: ${this.soundProfile.toUpperCase()} (M to mute)`);
    }
  }

  /**
   * Periodic lightweight telemetry update (throttled to ~10 Hz so 3D runs at pure 60 FPS).
   */
  public update(frame: SimulationFrame): void {
    const now = performance.now();
    if (this.warmupFrames < 10) {
      this.warmupFrames++;
      this.lastActivityTime = now;
    }

    // Auto-fade interface cleanly after inactivity (3.5s in Gallery, 12s in Live/Explore)
    const inactiveSec = (now - this.lastActivityTime) / 1000;
    const isInteractivePanelOpen =
      this.activeSidePanel !== 'none' ||
      this.diagOpen ||
      this.selectedPartId !== null ||
      frame.operatingMode === 'timemachine' ||
      frame.operatingMode === 'watchmaker' ||
      frame.operatingMode === 'explode' ||
      frame.operatingMode === 'explore' ||
      frame.operatingMode === 'xray' ||
      frame.operatingMode === 'astronomy' ||
      frame.activeDemo !== 'none';

    if (!this.cinemaEl.classList.contains('active')) {
      const shouldFade =
        (frame.operatingMode === 'gallery' && inactiveSec > 3.5) ||
        (!isInteractivePanelOpen && inactiveSec > 12.0);
      if (shouldFade && !this.uiHidden) {
        this.uiHidden = true;
        this.root.classList.add('ui-hidden');
      }
    }

    this.kioskPromptEl.classList.toggle(
      'visible',
      this.kioskMode && frame.operatingMode === 'gallery' && this.uiHidden
    );

    if (now - this.lastUiTickMs < 90) return;
    this.lastUiTickMs = now;

    // 1. Update Upper-Right Telemetry
    const d = new Date(frame.universeUtcMs);
    const pad = (n: number) => String(Math.floor(Math.abs(n))).padStart(2, '0');
    const localTimeStr = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
    const utcTimeStr = `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())} UTC`;
    this.timeEl.textContent = localTimeStr;

    const yearDisplay =
      frame.calendar.year <= 0
        ? `${Math.abs(frame.calendar.year - 1)} BCE`
        : String(frame.calendar.year);
    this.dateEl.textContent = `${frame.calendar.weekdayName.slice(0, 3).toUpperCase()} · ${pad(frame.calendar.day)} ${frame.calendar.monthName.slice(0, 3).toUpperCase()} ${yearDisplay} · ${utcTimeStr}`;

    const modeBadge =
      frame.calculationMode === 'mechanical'
        ? `<span class="pill-badge brass">MECH</span>`
        : `<span class="pill-badge">EPHEMERIS</span>`;
    const speedBadge =
      frame.paused
        ? `<span class="pill-badge warn">PAUSED</span>`
        : frame.speedMultiplier !== 1
          ? `<span class="pill-badge ${frame.isReversing ? 'warn' : 'brass'}">${this.formatSpeed(frame.speedMultiplier)}</span>`
          : `<span class="pill-badge"><span class="dot-live"></span>1×</span>`;
    const validBadge =
      frame.astronomy.validity === 'keplerian-extrapolation'
        ? `<span class="pill-badge warn">EXTRAPOLATED</span>`
        : '';

    this.metaEl.innerHTML = `<span>${frame.location.name}</span>${modeBadge}${speedBadge}${validBadge}`;

    // 2. Highlight active operating mode button
    this.modeBtns.forEach((btn, mode) => {
      btn.classList.toggle('active', mode === frame.operatingMode);
    });

    // 3. Render contextual Mode Drawer only when mode/state signature changes
    const drawerSig = [
      frame.operatingMode,
      frame.activeDemo,
      frame.calculationMode,
      frame.paused,
      frame.speedMultiplier.toFixed(2),
      Math.round(frame.explodeFactor * 100),
      Math.round(frame.xrayFactor * 100),
      this.instrument.getIsolatedAssembly(),
      this.instrument.isHeliocentric(),
      this.sim.gearTrain.getLunarPreset(),
      this.sim.pendulum.isRunning(),
      Math.round(this.sim.pendulum.getLength() * 1000),
      Math.round(frame.powerReserve.fraction * 100),
      frame.powerReserve.isDepleted,
      this.birthDateValue
    ].join('|');

    if (drawerSig !== this.lastDrawerSignature) {
      this.lastDrawerSignature = drawerSig;
      this.renderModeDrawer(frame);
    }

    // 4. Live-update Demo Banner when a signature demonstration is active
    this.renderDemoBanner(frame);

    // 5. Refresh Diagnostics table if open
    if (this.diagOpen) {
      this.renderDiagnostics();
    }
  }

  private renderDemoBanner(frame: SimulationFrame): void {
    const t = LOCALES[this.lang];
    if (frame.activeDemo === 'none') {
      this.demoBannerEl.classList.remove('open');
      return;
    }

    let html = '';
    if (frame.activeDemo === 'one-second') {
      html = `
        <span class="mono" style="color:var(--champagne-brass)">ONE SECOND (0.04×)</span>
        <span>Phase: <strong class="mono">${frame.escapement.phase.toUpperCase()}</strong> · Beat ${(frame.escapement.beatProgress * 100).toFixed(0)}%</span>
        <button class="ctrl-btn" id="demo-exit">Exit</button>
      `;
    } else if (frame.activeDemo === 'accumulated-error') {
      const lunErr = frame.lunarComparison.phaseErrorDays;
      const marsErr = frame.planetaryDrifts.mars.errorDeg;
      html = `
        <span class="mono" style="color:var(--champagne-brass)">ACCUMULATED ERROR</span>
        <span class="mono">Lunar Δ: ${lunErr >= 0 ? '+' : ''}${lunErr.toFixed(2)}d · Mars Δ: ${marsErr >= 0 ? '+' : ''}${marsErr.toFixed(2)}°</span>
        <button class="ctrl-btn" data-jump="100">+100y</button>
        <button class="ctrl-btn" data-jump="1000">+1,000y</button>
        <button class="ctrl-btn" data-jump="10000">+10,000y</button>
        <button class="ctrl-btn" id="demo-exit">Exit</button>
      `;
    } else if (frame.activeDemo === 'clock-stops') {
      html = frame.powerReserve.isDepleted
        ? `<span class="mono" style="color:var(--technical-red)">MAINSPRING DEPLETED — CLOCK STOPPED</span>
           <span>Universe continues advancing.</span>
           <button class="ctrl-btn accent" id="demo-wind">Wind & Restart</button>
           <button class="ctrl-btn" id="demo-exit">Exit</button>`
        : `<span class="mono" style="color:var(--champagne-brass)">THE CLOCK STOPS</span>
           <span class="mono">Reserve: ${(frame.powerReserve.fraction * 100).toFixed(0)}% · Pendulum arc: ${(frame.pendulum.currentAmplitudeRad * 57.3).toFixed(1)}°</span>
           <button class="ctrl-btn" id="demo-exit">Exit</button>`;
    } else if (frame.activeDemo === 'reverse-universe') {
      html = `
        <span class="mono" style="color:var(--technical-red)">REVERSE THE UNIVERSE</span>
        <span>${t.reverseDisclaimer}</span>
        <button class="ctrl-btn" id="demo-exit">Return to Live</button>
      `;
    } else if (frame.activeDemo === 'human-lifetime') {
      html = `
        <span class="mono" style="color:var(--champagne-brass)">ONE HUMAN LIFETIME</span>
        <span>Calculated locally — zero personal data stored.</span>
        <button class="ctrl-btn" id="demo-exit">Close</button>
      `;
    }

    this.demoBannerEl.innerHTML = html;
    this.demoBannerEl.classList.add('open');

    this.demoBannerEl.querySelector('#demo-exit')?.addEventListener('click', () => {
      this.actions.startDemo('none');
      this.actions.setMode('live');
    });
    this.demoBannerEl.querySelector('#demo-wind')?.addEventListener('click', () => {
      this.actions.windMainspring();
      this.actions.windMainspring();
      this.actions.windMainspring();
    });
    this.demoBannerEl.querySelectorAll<HTMLButtonElement>('[data-jump]').forEach((b) => {
      b.addEventListener('click', () => this.actions.jumpAccumulatedYears(Number(b.dataset.jump)));
    });
  }

  private renderModeDrawer(frame: SimulationFrame): void {
    const t = LOCALES[this.lang];

    // Special drawer for "One Human Lifetime" demonstration
    if (frame.activeDemo === 'human-lifetime') {
      const bDate = new Date(`${this.birthDateValue}T00:00:00Z`);
      const validBirth = !Number.isNaN(bDate.getTime()) ? bDate : new Date('1990-06-15T00:00:00Z');
      const report = computeHumanLifetime(validBirth, new Date());

      this.drawerEl.innerHTML = `
        <div class="drawer-row">
          <span class="drawer-label">Birth Date (Local Calculation Only)</span>
          <input type="date" class="kronos-input" id="lifetime-birth" value="${this.birthDateValue}" max="${new Date().toISOString().slice(0, 10)}" />
        </div>
        <div class="lifetime-grid mono">
          <div class="lifetime-cell"><div class="lifetime-val">${Math.round(report.daysLived).toLocaleString()}</div><div class="lifetime-lbl">Days Lived</div></div>
          <div class="lifetime-cell"><div class="lifetime-val">${Math.round(report.earthRotations).toLocaleString()}</div><div class="lifetime-lbl">Earth Rotations</div></div>
          <div class="lifetime-cell"><div class="lifetime-val">${report.solarOrbits.toFixed(2)}</div><div class="lifetime-lbl">Orbits Around Sun</div></div>
          <div class="lifetime-cell"><div class="lifetime-val">${report.lunarCycles.toFixed(1)}</div><div class="lifetime-lbl">Lunar Cycles</div></div>
          <div class="lifetime-cell"><div class="lifetime-val">${report.mercuryOrbits.toFixed(1)}</div><div class="lifetime-lbl">Mercury Orbits</div></div>
          <div class="lifetime-cell"><div class="lifetime-val">${report.jupiterOrbits.toFixed(2)} / ${report.saturnOrbits.toFixed(2)}</div><div class="lifetime-lbl">Jupiter / Saturn</div></div>
        </div>
        <div class="drawer-note mono">Approx. orbital distance traveled around the Sun: <strong>${(report.distanceTraveledKm / 1e9).toFixed(2)} billion km</strong></div>
      `;
      this.drawerEl.classList.add('open');
      this.drawerEl.querySelector('#lifetime-birth')?.addEventListener('change', (e) => {
        this.birthDateValue = (e.target as HTMLInputElement).value;
        this.lastDrawerSignature = '';
        this.renderModeDrawer(frame);
      });
      return;
    }

    if (frame.operatingMode === 'live' || frame.operatingMode === 'gallery') {
      this.drawerEl.classList.remove('open');
      return;
    }

    if (frame.operatingMode === 'explore') {
      this.drawerEl.innerHTML = `
        <div class="drawer-row">
          <span class="drawer-label">Camera Inspection Presets</span>
          <div style="display:flex;gap:5px;flex-wrap:wrap;">
            <button class="ctrl-btn" data-cam="front">Front Dial</button>
            <button class="ctrl-btn" data-cam="rear">Rear Movement</button>
            <button class="ctrl-btn" data-cam="escapement">Escapement Macro</button>
            <button class="ctrl-btn" data-cam="lunar">Lunar 3D</button>
            <button class="ctrl-btn" data-cam="calendar">Perpetual Calendar</button>
            <button class="ctrl-btn" data-cam="orrery">Planetary Orrery</button>
            <button class="ctrl-btn" data-cam="home">Reset (0)</button>
          </div>
        </div>
        <div class="drawer-note">Click any mechanical gear, hand, plate, jewel, or planet to inspect specifications and equations. Double-click to zoom closely.</div>
      `;
      this.drawerEl.classList.add('open');
      this.drawerEl.querySelectorAll<HTMLButtonElement>('[data-cam]').forEach((b) => {
        b.addEventListener('click', () => this.actions.flyToPreset(b.dataset.cam as CameraPresetId));
      });
      return;
    }

    if (frame.operatingMode === 'explode') {
      const pct = Math.round(frame.explodeFactor * 100);
      const iso = this.instrument.getIsolatedAssembly();
      const assemblies: Array<{ id: AssemblyId | 'all'; lbl: string }> = [
        { id: 'all', lbl: 'All' },
        { id: 'dial', lbl: 'Dial' },
        { id: 'orrery', lbl: 'Orrery' },
        { id: 'movement', lbl: 'Movement' },
        { id: 'escapement', lbl: 'Escapement' },
        { id: 'lunar', lbl: 'Lunar' },
        { id: 'calendar', lbl: 'Calendar' },
        { id: 'enclosure', lbl: 'Enclosure' }
      ];
      this.drawerEl.innerHTML = `
        <div class="drawer-row">
          <span class="drawer-label">Exploded Separation · <span class="mono">${pct}%</span></span>
          <input type="range" class="kronos-slider" id="explode-slider" min="0" max="100" value="${pct}" />
          <button class="ctrl-btn ${pct < 50 ? 'accent' : ''}" id="btn-exp-run">${pct < 50 ? 'Disassemble (8s)' : 'Reassemble (8s)'}</button>
        </div>
        <div class="drawer-row">
          <span class="drawer-label">Isolate</span>
          <div style="display:flex;gap:4px;flex-wrap:wrap;">
            ${assemblies.map((a) => `<button class="ctrl-btn ${iso === a.id ? 'active' : ''}" data-iso="${a.id}">${a.lbl}</button>`).join('')}
          </div>
        </div>
        <div class="drawer-note">${t.explodedKinematicNote}</div>
      `;
      this.drawerEl.classList.add('open');
      this.drawerEl.querySelector('#explode-slider')?.addEventListener('input', (e) => {
        this.actions.setExplodeTarget(Number((e.target as HTMLInputElement).value) / 100, false);
      });
      this.drawerEl.querySelector('#btn-exp-run')?.addEventListener('click', () => {
        this.actions.setExplodeTarget(pct < 50 ? 1 : 0, true);
      });
      this.drawerEl.querySelectorAll<HTMLButtonElement>('[data-iso]').forEach((b) => {
        b.addEventListener('click', () => this.actions.isolateAssembly(b.dataset.iso as AssemblyId | 'all'));
      });
      return;
    }

    if (frame.operatingMode === 'timemachine') {
      const dateIso = new Date(frame.universeUtcMs).toISOString().slice(0, 16);
      this.drawerEl.innerHTML = `
        <div class="drawer-row">
          <div class="virtual-crown" id="virtual-crown" title="Drag left or right to turn KRONOS time crown">
            <span>◂ DRAG TIME CROWN ▸</span>
          </div>
          <div style="display:flex;gap:4px;flex-wrap:wrap;">
            ${TIME_SPEED_PRESETS.map(
              (p) =>
                `<button class="ctrl-btn mono ${Math.abs(frame.speedMultiplier) === p.multiplier ? 'active' : ''}" data-speed="${p.multiplier}">${p.shortLabel}</button>`
            ).join('')}
            <button class="ctrl-btn ${frame.isReversing ? 'danger' : ''}" id="tm-rev">${frame.isReversing ? '◂ Reverse' : 'Reverse'}</button>
            <button class="ctrl-btn" id="tm-pause">${frame.paused ? 'Resume' : 'Pause'}</button>
            <button class="ctrl-btn accent" id="tm-now">Now (R)</button>
          </div>
        </div>
        <div class="drawer-row">
          <span class="drawer-label">Direct Date / Year (±10,000 yr)</span>
          <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
            <input type="datetime-local" class="kronos-input" id="tm-date" value="${dateIso}" />
            <input type="number" class="kronos-input" id="tm-year" value="${frame.calendar.year}" min="-8000" max="12000" style="width:84px;" />
            <button class="ctrl-btn" id="tm-go-year">Jump Year</button>
          </div>
        </div>
        <div class="drawer-row">
          <span class="drawer-label">Perpetual Calendar Tests</span>
          <div style="display:flex;gap:4px;flex-wrap:wrap;">
            ${CALENDAR_TRANSITION_PRESETS.map(
              (c) => `<button class="ctrl-btn" data-cal="${c.isoDate}" title="${c.description}">${c.label}</button>`
            ).join('')}
          </div>
        </div>
        <div class="drawer-note ${frame.isReversing || frame.astronomy.validity === 'keplerian-extrapolation' ? 'warn' : ''}">
          ${frame.isReversing ? t.reverseDisclaimer : `${frame.calendar.mechanismNote} · ${frame.astronomy.validityLabel}`}
        </div>
      `;
      this.drawerEl.classList.add('open');

      // Virtual Crown tactile pointer-drag scrubber
      const crown = this.drawerEl.querySelector<HTMLElement>('#virtual-crown');
      if (crown) {
        let dragging = false;
        let lastX = 0;
        crown.addEventListener('pointerdown', (e) => {
          dragging = true;
          lastX = e.clientX;
          crown.setPointerCapture(e.pointerId);
        });
        crown.addEventListener('pointermove', (e) => {
          if (!dragging) return;
          const dx = e.clientX - lastX;
          lastX = e.clientX;
          // Scale scrub step proportionally to active speed multiplier
          const stepSec = dx * Math.max(120, Math.abs(this.sim.getSpeedMultiplier()) * 0.6);
          this.actions.scrubCrownDelta(stepSec, dx * 0.06);
        });
        crown.addEventListener('pointerup', () => {
          dragging = false;
        });
      }

      this.drawerEl.querySelectorAll<HTMLButtonElement>('[data-speed]').forEach((b) => {
        b.addEventListener('click', () => {
          const sign = this.sim.getSpeedMultiplier() < 0 ? -1 : 1;
          this.sim.setSpeedMultiplier(Number(b.dataset.speed) * sign);
          this.sim.setPaused(false);
          this.lastDrawerSignature = '';
        });
      });
      this.drawerEl.querySelector('#tm-rev')?.addEventListener('click', () => {
        const cur = this.sim.getSpeedMultiplier();
        this.sim.setSpeedMultiplier(cur === 1 ? -60 : -cur);
        this.sim.setPaused(false);
        this.lastDrawerSignature = '';
      });
      this.drawerEl.querySelector('#tm-pause')?.addEventListener('click', () => {
        this.sim.togglePause();
        this.lastDrawerSignature = '';
      });
      this.drawerEl.querySelector('#tm-now')?.addEventListener('click', () => {
        this.sim.syncToRealTime();
        this.lastDrawerSignature = '';
      });
      this.drawerEl.querySelector('#tm-date')?.addEventListener('change', (e) => {
        const ms = Date.parse((e.target as HTMLInputElement).value + 'Z');
        if (!Number.isNaN(ms)) this.sim.setUtcMs(ms);
      });
      this.drawerEl.querySelector('#tm-go-year')?.addEventListener('click', () => {
        const yr = Number((this.drawerEl.querySelector('#tm-year') as HTMLInputElement).value);
        if (Number.isFinite(yr)) {
          const ms = Date.UTC(2000, 0, 1, 12, 0, 0) + (yr - 2000) * 365.2425 * 86_400_000;
          this.sim.setUtcMs(ms);
        }
      });
      this.drawerEl.querySelectorAll<HTMLButtonElement>('[data-cal]').forEach((b) => {
        b.addEventListener('click', () => this.actions.jumpCalendarPreset(b.dataset.cal!));
      });
      return;
    }

    if (frame.operatingMode === 'xray') {
      const pct = Math.round(frame.xrayFactor * 100);
      this.drawerEl.innerHTML = `
        <div class="drawer-row">
          <span class="drawer-label">Structural Transparency · <span class="mono">${pct}%</span></span>
          <input type="range" class="kronos-slider" id="xray-slider" min="0" max="100" value="${pct}" />
        </div>
        <div class="drawer-note mono">
          Energy Pathway: Mainspring Barrel (04.02) → Center Wheel (04.08) → Third Wheel (04.12) → Escape Wheel (04.17) ⇄ Deadbeat Anchor (04.18a) &amp; Pendulum (04.29) → Motion Work &amp; Planetary Orrery.
        </div>
      `;
      this.drawerEl.classList.add('open');
      this.drawerEl.querySelector('#xray-slider')?.addEventListener('input', (e) => {
        this.actions.setXRayValue(Number((e.target as HTMLInputElement).value) / 100);
      });
      return;
    }

    if (frame.operatingMode === 'astronomy') {
      const helio = this.instrument.isHeliocentric();
      const retroList = PLANET_CATALOG.filter((p) => frame.astronomy.planets[p.key].isRetrograde)
        .map((p) => p.name)
        .join(', ');
      const season = frame.astronomy.nextSolsticeOrEquinox
        ? `${frame.astronomy.nextSolsticeOrEquinox.label}: ${frame.astronomy.nextSolsticeOrEquinox.date.toISOString().slice(0, 10)}`
        : 'Outside ephemeris event window';
      const eclipse = frame.astronomy.nextSolarEclipse
        ? `Next Solar Eclipse: ${frame.astronomy.nextSolarEclipse.peak.toISOString().slice(0, 10)}`
        : '';

      this.drawerEl.innerHTML = `
        <div class="drawer-row">
          <span class="drawer-label">Astronomical Observatory View</span>
          <div style="display:flex;gap:5px;flex-wrap:wrap;">
            <button class="ctrl-btn ${helio ? 'active' : ''}" id="astro-helio">Heliocentric</button>
            <button class="ctrl-btn ${!helio ? 'active' : ''}" id="astro-geo">Geocentric</button>
            <button class="ctrl-btn" id="astro-lunar">Inspect 3D Moon</button>
            <button class="ctrl-btn ${frame.calculationMode === 'mechanical' ? 'active' : ''}" id="astro-mech">
              ${frame.calculationMode === 'mechanical' ? 'Mode: Mechanical Gears' : 'Mode: Ephemeris'}
            </button>
          </div>
        </div>
        <div class="drawer-note mono">
          Sun: ${frame.astronomy.zodiacSymbol} ${frame.astronomy.zodiacSign} ${frame.astronomy.zodiacDegree.toFixed(1)}° ·
          EoT: ${frame.astronomy.equationOfTimeMinutes >= 0 ? '+' : ''}${frame.astronomy.equationOfTimeMinutes.toFixed(1)}m ·
          Moon: ${frame.astronomy.lunarPhaseName} (${(frame.astronomy.lunarIllumination * 100).toFixed(0)}%) ·
          Retrograde: ${retroList || 'None'} ·
          ${season}${eclipse ? ' · ' + eclipse : ''}
        </div>
        <div class="drawer-note">${t.scaleDisclosure}</div>
      `;
      this.drawerEl.classList.add('open');
      this.drawerEl.querySelector('#astro-helio')?.addEventListener('click', () => {
        if (!this.instrument.isHeliocentric()) this.actions.toggleHeliocentric();
      });
      this.drawerEl.querySelector('#astro-geo')?.addEventListener('click', () => {
        if (this.instrument.isHeliocentric()) this.actions.toggleHeliocentric();
      });
      this.drawerEl.querySelector('#astro-lunar')?.addEventListener('click', () => {
        this.actions.setAstronomyTarget(0);
        this.actions.flyToPreset('lunar');
      });
      this.drawerEl.querySelector('#astro-mech')?.addEventListener('click', () => {
        this.sim.setCalculationMode(frame.calculationMode === 'mechanical' ? 'precision' : 'mechanical');
        this.lastDrawerSignature = '';
      });
      return;
    }

    if (frame.operatingMode === 'watchmaker') {
      const pendLenMm = (this.sim.pendulum.getLength() * 1000).toFixed(1);
      const rateErr = this.sim.pendulum.getDailyRateErrorSeconds();
      const lunarPreset = this.sim.gearTrain.getLunarPreset();
      const resPct = Math.round(frame.powerReserve.fraction * 100);

      this.drawerEl.innerHTML = `
        <div class="drawer-row">
          <span class="drawer-label">The Watchmaker’s Bench</span>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button class="ctrl-btn accent" id="wm-wind">Wind Mainspring (${resPct}% · ${frame.powerReserve.hoursRemaining.toFixed(0)}h)</button>
            <button class="ctrl-btn ${!this.sim.pendulum.isRunning() ? 'danger' : ''}" id="wm-pend">${this.sim.pendulum.isRunning() ? 'Stop Pendulum' : 'Start Pendulum'}</button>
            <button class="ctrl-btn" id="wm-reset">Reset &amp; Calibrate</button>
          </div>
        </div>
        <div class="drawer-row">
          <span class="drawer-label">Pendulum Length · <span class="mono">${pendLenMm} mm (${rateErr >= 0 ? '+' : ''}${rateErr.toFixed(0)} s/day)</span></span>
          <input type="range" class="kronos-slider" id="wm-pend-len" min="880" max="1100" step="0.5" value="${pendLenMm}" />
        </div>
        <div class="drawer-row">
          <span class="drawer-label">Lunar Gear Train</span>
          <div style="display:flex;gap:5px;flex-wrap:wrap;">
            ${(Object.keys(LUNAR_PRESETS) as LunarPresetId[])
              .map(
                (id) =>
                  `<button class="ctrl-btn ${lunarPreset === id ? 'active' : ''}" data-lunar="${id}">${LUNAR_PRESETS[id].label}</button>`
              )
              .join('')}
          </div>
        </div>
        <div class="drawer-note mono">
          Active Lunar Drift: ${frame.lunarComparison.phaseErrorDays >= 0 ? '+' : ''}${frame.lunarComparison.phaseErrorDays.toFixed(3)} days (${LUNAR_PRESETS[lunarPreset].synodicDays.toFixed(5)} d/lunation). Click any gear in 3D to modify its tooth count.
        </div>
      `;
      this.drawerEl.classList.add('open');

      this.drawerEl.querySelector('#wm-wind')?.addEventListener('click', () => this.actions.windMainspring());
      this.drawerEl.querySelector('#wm-pend')?.addEventListener('click', () => this.actions.togglePendulum());
      this.drawerEl.querySelector('#wm-reset')?.addEventListener('click', () => this.actions.resetWatchmaker());
      this.drawerEl.querySelector('#wm-pend-len')?.addEventListener('input', (e) => {
        this.actions.setPendulumLength(Number((e.target as HTMLInputElement).value) / 1000);
      });
      this.drawerEl.querySelectorAll<HTMLButtonElement>('[data-lunar]').forEach((b) => {
        b.addEventListener('click', () => this.actions.setLunarPreset(b.dataset.lunar as LunarPresetId));
      });
    }
  }

  private renderInspector(part: InspectablePart): void {
    const t = LOCALES[this.lang];
    const isWatchmakerGear =
      this.sim.getOperatingMode() === 'watchmaker' && typeof part.teeth === 'number';

    this.inspectorEl.innerHTML = `
      <div class="insp-head">
        <div>
          <div class="insp-code mono">${part.code} · ${part.assembly.toUpperCase()}</div>
          <div class="insp-title">${part.name}</div>
        </div>
        <button class="ctrl-btn" id="insp-close" style="padding:2px 7px;">×</button>
      </div>
      <div class="insp-tabs">
        <button class="insp-tab ${this.inspectTab === 'discover' ? 'active' : ''}" data-tab="discover">${t.discover}</button>
        <button class="insp-tab ${this.inspectTab === 'understand' ? 'active' : ''}" data-tab="understand">${t.understand}</button>
        <button class="insp-tab ${this.inspectTab === 'investigate' ? 'active' : ''}" data-tab="investigate">${t.investigate}</button>
      </div>
      <div class="insp-body">${part.education[this.inspectTab]}</div>
      <div class="spec-grid mono">
        <span class="spec-key">Material</span><span class="spec-val">${part.material}</span>
        ${part.teeth !== undefined ? `<span class="spec-key">Teeth</span><span class="spec-val">${part.teeth}</span>` : ''}
        ${part.moduleMm !== undefined ? `<span class="spec-key">Module</span><span class="spec-val">${part.moduleMm} mm</span>` : ''}
        ${part.pitchDiameterMm !== undefined ? `<span class="spec-key">Pitch Ø</span><span class="spec-val">${part.pitchDiameterMm} mm</span>` : ''}
        ${part.rpm !== undefined ? `<span class="spec-key">Velocity</span><span class="spec-val">${part.rpm >= 0 ? '+' : ''}${part.rpm.toFixed(5)} RPM</span>` : ''}
        <span class="spec-key">Function</span><span class="spec-val">${part.purpose}</span>
        <span class="spec-key">Connected</span><span class="spec-val">${part.connectedTo}</span>
      </div>
      ${
        isWatchmakerGear
          ? `<div class="drawer-row" style="padding-top:8px;border-top:1px solid var(--ui-border);">
               <span class="drawer-label">Watchmaker Tooth Count</span>
               <input type="number" class="kronos-input" id="wm-teeth-input" min="10" max="150" value="${part.teeth}" style="width:72px;" />
               <button class="ctrl-btn accent" id="wm-teeth-apply">Apply</button>
             </div>`
          : ''
      }
    `;
    this.inspectorEl.classList.add('open');

    this.inspectorEl.querySelector('#insp-close')?.addEventListener('click', () => {
      this.instrument.setSelectedPart(null);
      this.setSelectedPart(null);
    });
    this.inspectorEl.querySelectorAll<HTMLButtonElement>('.insp-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.inspectTab = btn.dataset.tab as 'discover' | 'understand' | 'investigate';
        this.renderInspector(part);
      });
    });
    this.inspectorEl.querySelector('#wm-teeth-apply')?.addEventListener('click', () => {
      const val = Number((this.inspectorEl.querySelector('#wm-teeth-input') as HTMLInputElement).value);
      if (Number.isFinite(val)) {
        this.actions.setToothOverride(part.id, val);
        const updated = this.instrument.getPart(part.id);
        if (updated) this.renderInspector(updated);
      }
    });
  }

  private renderSidePanel(): void {
    const t = LOCALES[this.lang];

    if (this.activeSidePanel === 'experiences') {
      this.sidePanelEl.innerHTML = `
        <div class="insp-head">
          <div>
            <div class="insp-code mono">SIGNATURE DEMONSTRATIONS</div>
            <div class="insp-title">Five Mechanical Investigations</div>
          </div>
          <button class="ctrl-btn" id="panel-close">×</button>
        </div>
        <button class="ctrl-btn" style="text-align:left;padding:9px 11px;" data-demo="one-second">
          <strong>${t.demos.oneSecond}</strong><br/><span class="drawer-note">Slow the escapement to 0.04× and inspect a single second of impulse release.</span>
        </button>
        <button class="ctrl-btn" style="text-align:left;padding:9px 11px;" data-demo="human-lifetime">
          <strong>${t.demos.humanLifetime}</strong><br/><span class="drawer-note">Calculate orbits, lunar cycles, and distance traveled since your birth date locally.</span>
        </button>
        <button class="ctrl-btn" style="text-align:left;padding:9px 11px;" data-demo="accumulated-error">
          <strong>${t.demos.accumulatedError}</strong><br/><span class="drawer-note">Compare mechanical gear ratios vs astronomical ephemeris at +100, +1,000, +10,000 yrs.</span>
        </button>
        <button class="ctrl-btn" style="text-align:left;padding:9px 11px;" data-demo="clock-stops">
          <strong>${t.demos.clockStops}</strong><br/><span class="drawer-note">Watch power reserve deplete until the pendulum halts while the universe keeps moving.</span>
        </button>
        <button class="ctrl-btn" style="text-align:left;padding:9px 11px;" data-demo="reverse-universe">
          <strong>${t.demos.reverseUniverse}</strong><br/><span class="drawer-note">Accelerate backward through time and watch planetary orbits &amp; phases unwind.</span>
        </button>
      `;
      this.sidePanelEl.querySelectorAll<HTMLButtonElement>('[data-demo]').forEach((b) => {
        b.addEventListener('click', () => {
          this.actions.startDemo(b.dataset.demo as SignatureDemoId);
          this.closePopovers();
        });
      });
    } else if (this.activeSidePanel === 'settings') {
      const loc = this.sim.getLocation();
      const calcMode = this.sim.getCalculationMode();
      this.sidePanelEl.innerHTML = `
        <div class="insp-head">
          <div>
            <div class="insp-code mono">EXHIBITION CONFIGURATION</div>
            <div class="insp-title">Environment &amp; Instrument</div>
          </div>
          <button class="ctrl-btn" id="panel-close">×</button>
        </div>

        <div class="drawer-label">Exhibition Environment (1 / 2 / 3)</div>
        <div style="display:flex;gap:5px;">
          <button class="ctrl-btn ${this.theme === 'white' ? 'active' : ''}" data-theme="white">I. Museum White</button>
          <button class="ctrl-btn ${this.theme === 'midnight' ? 'active' : ''}" data-theme="midnight">II. Midnight</button>
          <button class="ctrl-btn ${this.theme === 'atelier' ? 'active' : ''}" data-theme="atelier">III. Atelier</button>
        </div>

        <div class="drawer-label">Astronomical Driver Mode</div>
        <div style="display:flex;gap:5px;">
          <button class="ctrl-btn ${calcMode === 'precision' ? 'active' : ''}" data-calc="precision">Precision Ephemeris</button>
          <button class="ctrl-btn ${calcMode === 'mechanical' ? 'active' : ''}" data-calc="mechanical">Mechanical Gear Ratios</button>
        </div>

        <div class="drawer-label">Spatial Audio Profile</div>
        <div style="display:flex;gap:4px;flex-wrap:wrap;">
          ${(['silent', 'mechanical', 'chimes', 'atmospheric'] as SoundProfile[])
            .map((p) => `<button class="ctrl-btn ${this.soundProfile === p ? 'active' : ''}" data-sound="${p}">${p}</button>`)
            .join('')}
        </div>

        <div class="drawer-label">Observer Location (Sunrise / Sidereal)</div>
        <div style="display:flex;gap:6px;">
          <select class="kronos-select" id="set-loc" style="flex:1;">
            ${PRESET_LOCATIONS.map(
              (l, idx) => `<option value="${idx}" ${l.name === loc.name ? 'selected' : ''}>${l.name}</option>`
            ).join('')}
          </select>
          <button class="ctrl-btn" id="set-geoloc">Use Device</button>
        </div>

        <div class="drawer-label">Rendering Quality Tier</div>
        <div style="display:flex;gap:4px;">
          ${(['low', 'medium', 'high', 'exhibition'] as QualityTier[])
            .map((q) => `<button class="ctrl-btn ${this.quality === q ? 'active' : ''}" data-qual="${q}">${q}</button>`)
            .join('')}
        </div>

        <div class="drawer-label">Language</div>
        <div style="display:flex;gap:5px;">
          ${(['en', 'fr', 'de'] as LanguageCode[])
            .map((l) => `<button class="ctrl-btn ${this.lang === l ? 'active' : ''}" data-lang="${l}">${l.toUpperCase()}</button>`)
            .join('')}
        </div>

        <div style="display:flex;gap:6px;padding-top:6px;border-top:1px solid var(--ui-border);">
          <button class="ctrl-btn" id="set-replay">Replay 20s Intro</button>
          <button class="ctrl-btn" id="set-diag">Diagnostics (D)</button>
        </div>
      `;

      this.sidePanelEl.querySelectorAll<HTMLButtonElement>('[data-theme]').forEach((b) => {
        b.addEventListener('click', () => this.actions.setTheme(b.dataset.theme as ExhibitionTheme));
      });
      this.sidePanelEl.querySelectorAll<HTMLButtonElement>('[data-calc]').forEach((b) => {
        b.addEventListener('click', () => {
          this.sim.setCalculationMode(b.dataset.calc as 'precision' | 'mechanical');
          this.renderSidePanel();
        });
      });
      this.sidePanelEl.querySelectorAll<HTMLButtonElement>('[data-sound]').forEach((b) => {
        b.addEventListener('click', () => this.actions.setSoundProfile(b.dataset.sound as SoundProfile));
      });
      this.sidePanelEl.querySelector('#set-loc')?.addEventListener('change', (e) => {
        const idx = Number((e.target as HTMLSelectElement).value);
        this.sim.setLocation(PRESET_LOCATIONS[idx]);
      });
      this.sidePanelEl.querySelector('#set-geoloc')?.addEventListener('click', () => this.actions.requestGeoLocation());
      this.sidePanelEl.querySelectorAll<HTMLButtonElement>('[data-qual]').forEach((b) => {
        b.addEventListener('click', () => this.actions.setQuality(b.dataset.qual as QualityTier));
      });
      this.sidePanelEl.querySelectorAll<HTMLButtonElement>('[data-lang]').forEach((b) => {
        b.addEventListener('click', () => this.actions.setLanguage(b.dataset.lang as LanguageCode));
      });
      this.sidePanelEl.querySelector('#set-replay')?.addEventListener('click', () => {
        this.closePopovers();
        this.actions.replayIntro();
      });
      this.sidePanelEl.querySelector('#set-diag')?.addEventListener('click', () => {
        this.closePopovers();
        this.actions.toggleDiagnostics();
      });
    } else if (this.activeSidePanel === 'info') {
      this.sidePanelEl.innerHTML = `
        <div class="insp-head">
          <div>
            <div class="insp-code mono">CORE LOOP STUDIO · No. 001</div>
            <div class="insp-title">KRONOS Technical Reference</div>
          </div>
          <button class="ctrl-btn" id="panel-close">×</button>
        </div>
        <div class="drawer-note">
          Interactive 90 cm astronomical clock and planetary orrery featuring ${this.instrument.getPartCount()} selectable components and ${this.sim.gearTrain.getAllNodes().length} mathematically meshing gears driven from a closed-form kinematic graph.
        </div>
        <div class="spec-grid mono">
          <span class="spec-key">E / X / T</span><span class="spec-val">Explode / X-Ray / Time</span>
          <span class="spec-key">A / W / G</span><span class="spec-val">Astronomy / Watchmaker / Gallery</span>
          <span class="spec-key">1 / 2 / 3</span><span class="spec-val">White / Midnight / Atelier</span>
          <span class="spec-key">Space / R</span><span class="spec-val">Pause / Return to Current Time</span>
          <span class="spec-key">+ / − / ← →</span><span class="spec-val">Adjust Speed / Step Time</span>
          <span class="spec-key">D / H / M</span><span class="spec-val">Diagnostics / Hide UI / Mute</span>
          <span class="spec-key">F / 0 / Esc</span><span class="spec-val">Fullscreen / Reset Cam / Exit</span>
        </div>
      `;
    } else if (this.activeSidePanel === 'admin') {
      this.sidePanelEl.innerHTML = `
        <div class="insp-head">
          <div>
            <div class="insp-code mono">HIDDEN EXHIBITION ADMIN</div>
            <div class="insp-title">Museum &amp; Kiosk Settings</div>
          </div>
          <button class="ctrl-btn" id="panel-close">×</button>
        </div>
        <div class="drawer-label">Institutional Branding Name</div>
        <input type="text" class="kronos-input" id="adm-inst" value="${this.institutionName}" placeholder="e.g. Deutsches Museum · Munich" />
        <label style="display:flex;align-items:center;gap:8px;font-size:11px;">
          <input type="checkbox" id="adm-kiosk" ${this.kioskMode ? 'checked' : ''} /> Enable Museum Kiosk Mode (Auto-Gallery Reset)
        </label>
        <label style="display:flex;align-items:center;gap:8px;font-size:11px;">
          <input type="checkbox" id="adm-lock" ${this.kioskLockKeys ? 'checked' : ''} /> Disable Visitor Keyboard Shortcuts
        </label>
        <div class="drawer-row">
          <span class="drawer-label">Inactivity Reset (sec)</span>
          <input type="number" class="kronos-input" id="adm-timeout" value="${this.kioskTimeoutSec}" min="15" max="600" style="width:78px;" />
        </div>
        <button class="ctrl-btn accent" id="adm-apply">Apply Exhibition Settings</button>
        <div class="drawer-note mono">URL params: ?mode=kiosk|gallery&amp;theme=white|midnight|atelier&amp;audio=off&amp;quality=exhibition&amp;language=en</div>
      `;
      this.sidePanelEl.querySelector('#adm-apply')?.addEventListener('click', () => {
        const inst = (this.sidePanelEl.querySelector('#adm-inst') as HTMLInputElement).value.trim();
        const kiosk = (this.sidePanelEl.querySelector('#adm-kiosk') as HTMLInputElement).checked;
        const lock = (this.sidePanelEl.querySelector('#adm-lock') as HTMLInputElement).checked;
        const timeout = Number((this.sidePanelEl.querySelector('#adm-timeout') as HTMLInputElement).value) || 90;
        this.actions.setInstitutionName(inst);
        this.actions.setKioskSettings(kiosk, timeout, lock);
        this.closePopovers();
      });
    }

    this.sidePanelEl.querySelector('#panel-close')?.addEventListener('click', () => this.closePopovers());
  }

  private renderDiagnostics(): void {
    const report = this.sim.gearTrain.validateIntegrity();
    const nodes = this.sim.gearTrain.getAllNodes();

    this.diagPanelEl.innerHTML = `
      <div class="insp-head">
        <div>
          <div class="insp-code">MECHANICAL INTEGRITY INSPECTOR (D)</div>
          <div style="font-size:13px;font-weight:600;color:${report.allPassed ? '#63C98D' : '#E06C65'};">
            ${report.allPassed ? '● ALL KINEMATIC CONSTRAINTS VERIFIED' : '▲ WARNINGS DETECTED'}
          </div>
        </div>
        <button class="ctrl-btn" id="diag-close" style="color:#ECE9E1;border-color:rgba(255,255,255,0.2);">×</button>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px 10px;font-size:10px;color:#C8CDD6;">
        <span>Nodes Connected: ${report.connectedNodes}/${report.totalNodes}</span>
        <span>External Meshes: ${report.meshChecks.length}</span>
        <span>Seconds Hand: ${report.secondHandRpm.toFixed(6)} RPM</span>
        <span>Minute Hand: ${report.minuteHandRpm.toFixed(6)} RPM</span>
        <span>Hour Hand: ${report.hourHandRpm.toFixed(6)} RPM</span>
        <span>Lunar Synodic: ${report.lunarSynodicDays.toFixed(5)} d</span>
      </div>
      ${
        report.warnings.length > 0
          ? `<div style="color:#E06C65;font-size:10px;">${report.warnings.join('<br/>')}</div>`
          : ''
      }
      <table class="diag-table">
        <thead><tr><th>Code</th><th>Gear</th><th>N</th><th>m (mm)</th><th>Pitch Ø</th><th>RPM</th></tr></thead>
        <tbody>
          ${nodes
            .slice(0, 18)
            .map(
              (n) =>
                `<tr><td>${n.code}</td><td style="max-width:160px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="${n.name}">${n.name}</td><td>${n.effectiveTeeth}</td><td>${(n.module * 1000).toFixed(2)}</td><td>${(n.pitchDiameter * 1000).toFixed(1)}</td><td>${n.rpm.toFixed(4)}</td></tr>`
            )
            .join('')}
        </tbody>
      </table>
      <div style="font-size:10px;color:#9BA1AB;">Showing 22 of ${nodes.length} kinematic gears · 3D pitch circles &amp; mesh contacts rendered live.</div>
    `;

    this.diagPanelEl.querySelector('#diag-close')?.addEventListener('click', () => {
      this.actions.toggleDiagnostics();
    });
  }

  private formatSpeed(mult: number): string {
    const sign = mult < 0 ? '−' : '';
    const a = Math.abs(mult);
    if (a < 1) return `${sign}${a.toFixed(2)}×`;
    if (a >= 1e9) return `${sign}${(a / 1e9).toFixed(2)}B×`;
    if (a >= 1e6) return `${sign}${(a / 1e6).toFixed(2)}M×`;
    if (a >= 1e3) return `${sign}${(a / 1e3).toFixed(1)}k×`;
    return `${sign}${Math.round(a)}×`;
  }
}
