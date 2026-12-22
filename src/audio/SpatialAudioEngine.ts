import * as THREE from 'three';
import { INSTRUMENT_CENTER_Y } from '../rendering/KronosInstrument.ts';

export type SoundProfile = 'silent' | 'mechanical' | 'chimes' | 'atmospheric';

/**
 * Spatial Web Audio API Mechanical & Horological Sound Engine.
 * 100% procedurally synthesized — zero external audio file dependencies.
 *
 * Features:
 *  - Distance-attenuated stereo tick & tock originating at the Anchor Escapement
 *  - Dynamic low-pass enclosure filter (closing sapphire glass attenuates > 3.2 kHz)
 *  - Winding ratchet clicks, crown detents, midnight calendar clicks, glass/metallic disassembly cues
 *  - Quarter-hour, hourly, and distinctive midnight cathedral-bell chimes
 */
export class SpatialAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private enclosureFilter: BiquadFilterNode | null = null;
  private ambientGain: GainNode | null = null;
  private ambientOsc1: OscillatorNode | null = null;
  private ambientOsc2: OscillatorNode | null = null;

  private profile: SoundProfile = 'mechanical';
  private muted = false;
  private unlocked = false;

  private escapementWorldPos = new THREE.Vector3(0.036, INSTRUMENT_CENTER_Y + 0.13, -0.075);
  private lastCameraDist = 2.0;
  private lastCameraPan = 0;
  private lastChimeQuarterKey = '';

  public unlock(): void {
    if (this.unlocked && this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted || this.profile === 'silent' ? 0 : 0.72;

    this.enclosureFilter = this.ctx.createBiquadFilter();
    this.enclosureFilter.type = 'lowpass';
    this.enclosureFilter.frequency.value = 3400;
    this.enclosureFilter.Q.value = 0.7;

    this.enclosureFilter.connect(this.masterGain);
    this.masterGain.connect(this.ctx.destination);

    // Subtle atmospheric observatory resonance drone (only audible when profile === 'atmospheric')
    this.ambientGain = this.ctx.createGain();
    this.ambientGain.gain.value = 0;
    this.ambientOsc1 = this.ctx.createOscillator();
    this.ambientOsc2 = this.ctx.createOscillator();
    this.ambientOsc1.type = 'sine';
    this.ambientOsc2.type = 'triangle';
    this.ambientOsc1.frequency.value = 65.41; // C2
    this.ambientOsc2.frequency.value = 98.0; // G2
    const ambFilter = this.ctx.createBiquadFilter();
    ambFilter.type = 'lowpass';
    ambFilter.frequency.value = 260;
    this.ambientOsc1.connect(ambFilter);
    this.ambientOsc2.connect(ambFilter);
    ambFilter.connect(this.ambientGain);
    this.ambientGain.connect(this.masterGain);
    this.ambientOsc1.start();
    this.ambientOsc2.start();

    this.unlocked = true;
    this.syncProfileGains();
  }

  public getProfile(): SoundProfile {
    return this.profile;
  }

  public setProfile(profile: SoundProfile): void {
    this.profile = profile;
    if (profile !== 'silent') this.unlock();
    this.syncProfileGains();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    this.syncProfileGains();
    return this.muted;
  }

  public setMuted(m: boolean): void {
    this.muted = m;
    this.syncProfileGains();
  }

  private syncProfileGains(): void {
    if (!this.ctx || !this.masterGain || !this.ambientGain) return;
    const now = this.ctx.currentTime;
    const active = !this.muted && this.profile !== 'silent';
    this.masterGain.gain.setTargetAtTime(active ? 0.72 : 0, now, 0.08);
    this.ambientGain.gain.setTargetAtTime(active && this.profile === 'atmospheric' ? 0.032 : 0, now, 0.45);
  }

  /**
   * Updates spatial distance attenuation, stereo pan, and sapphire-glass enclosure low-pass cutoff.
   */
  public updateSpatialContext(camera: THREE.Camera, explodeFactor: number): void {
    this.lastCameraDist = camera.position.distanceTo(this.escapementWorldPos);

    // Stereo pan relative to camera right vector
    const toEsc = new THREE.Vector3().subVectors(this.escapementWorldPos, camera.position).normalize();
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
    this.lastCameraPan = Math.max(-0.85, Math.min(0.85, toEsc.dot(right)));

    if (this.ctx && this.enclosureFilter) {
      // Closed glass (explode=0): soft warm attenuation at ~3.2 kHz; open glass (explode>0.25): crisp bright 11 kHz!
      const glassOpen = Math.min(1, explodeFactor * 3.5);
      const cutoff = 3200 + glassOpen * 8200;
      this.enclosureFilter.frequency.setTargetAtTime(cutoff, this.ctx.currentTime, 0.1);
    }
  }

  private canPlayMechanical(): boolean {
    return this.unlocked && !!this.ctx && !this.muted && this.profile !== 'silent';
  }

  /**
   * Authentic mechanical tick or tock: crisp hardened-steel escapement lock + ruby impulse overtone.
   * Zooming close to the escapement makes it markedly more prominent and detailed!
   */
  public playEscapementBeat(parity: 'tick' | 'tock'): void {
    if (!this.canPlayMechanical() || !this.ctx || !this.enclosureFilter) return;

    const now = this.ctx.currentTime;
    // Distance attenuation: loud & intimate at macro (0.35m), restrained & refined at gallery distance (2.2m)
    const distGain = Math.min(1.0, Math.max(0.14, 0.72 / (0.35 + this.lastCameraDist * 0.85)));

    const panner = this.ctx.createStereoPanner();
    panner.pan.value = this.lastCameraPan;
    panner.connect(this.enclosureFilter);

    // 1. Primary crisp metallic impulse (high-Q resonator)
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'triangle';
    const baseFreq = parity === 'tick' ? 2380 : 2040;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.42, now + 0.018);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.28 * distGain, now + 0.0015);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.026);

    osc.connect(env);
    env.connect(panner);
    osc.start(now);
    osc.stop(now + 0.032);

    // 2. Secondary micro-double-tap (drop + lock acoustic signature of deadbeat escapement)
    const osc2 = this.ctx.createOscillator();
    const env2 = this.ctx.createGain();
    osc2.type = 'sine';
    const lockFreq = parity === 'tick' ? 4200 : 3780;
    osc2.frequency.setValueAtTime(lockFreq, now + 0.009);
    env2.gain.setValueAtTime(0.0001, now + 0.009);
    env2.gain.linearRampToValueAtTime(0.11 * distGain, now + 0.0105);
    env2.gain.exponentialRampToValueAtTime(0.0001, now + 0.024);

    osc2.connect(env2);
    env2.connect(panner);
    osc2.start(now + 0.009);
    osc2.stop(now + 0.028);
  }

  /**
   * Crisp spring-loaded winding ratchet click burst when winding the mainspring.
   */
  public playWindingRatchet(clicks = 5): void {
    if (!this.canPlayMechanical() || !this.ctx || !this.enclosureFilter) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < clicks; i++) {
      const t = now + i * 0.048;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(1650 + i * 55, t);
      osc.frequency.exponentialRampToValueAtTime(620, t + 0.016);
      env.gain.setValueAtTime(0.0001, t);
      env.gain.linearRampToValueAtTime(0.14, t + 0.002);
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.022);
      osc.connect(env);
      env.connect(this.enclosureFilter);
      osc.start(t);
      osc.stop(t + 0.026);
    }
  }

  /**
   * Soft metallic chime / glide cue for Exploded View disassembly or glass lift.
   */
  public playDisassemblyCue(expanding: boolean): void {
    if (!this.canPlayMechanical() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const freqs = expanding ? [523.25, 659.25, 783.99] : [783.99, 659.25, 523.25];
    freqs.forEach((f, idx) => {
      const t = now + idx * 0.14;
      const osc = this.ctx!.createOscillator();
      const env = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      env.gain.setValueAtTime(0.0001, t);
      env.gain.linearRampToValueAtTime(0.045, t + 0.03);
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.85);
      osc.connect(env);
      env.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + 0.9);
    });
  }

  /**
   * Crisp mechanical detent click for calendar midnight jump or UI crown step.
   */
  public playMechanicalClick(pitch = 1280): void {
    if (!this.canPlayMechanical() || !this.ctx || !this.enclosureFilter) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * 0.45, now + 0.02);
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.14, now + 0.002);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);
    osc.connect(env);
    env.connect(this.enclosureFilter);
    osc.start(now);
    osc.stop(now + 0.035);
  }

  /**
   * Checks live local time and plays cathedral tubular bell chimes on quarter-hours,
   * full hours, and a distinctive midnight sequence when SoundProfile === 'chimes'.
   */
  public checkAndPlayChimes(date: Date, speedMultiplier: number): void {
    if (!this.unlocked || !this.ctx || this.muted || this.profile !== 'chimes') return;
    if (Math.abs(speedMultiplier) > 2) return;

    const h = date.getHours();
    const m = date.getMinutes();
    const s = date.getSeconds();
    if (s > 1 || m % 15 !== 0) return;

    const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}-${h}-${m}`;
    if (key === this.lastChimeQuarterKey) return;
    this.lastChimeQuarterKey = key;

    if (m === 0 && h === 0) {
      // Distinctive Midnight Sequence (Westminster full phrase + deep harmonic chord)
      this.playBellPhrase([329.63, 293.66, 261.63, 196.0, 261.63, 293.66, 329.63, 261.63], 0.55);
    } else if (m === 0) {
      // Hourly chime phrase + strike
      const strikes = h % 12 || 12;
      const notes = [329.63, 293.66, 261.63, 196.0];
      for (let i = 0; i < Math.min(strikes, 6); i++) notes.push(130.81);
      this.playBellPhrase(notes, 0.62);
    } else {
      // Quarter-hour delicate 4-note Westminster motif
      this.playBellPhrase([329.63, 293.66, 261.63, 196.0], 0.48);
    }
  }

  private playBellPhrase(freqs: number[], spacingSec: number): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    freqs.forEach((f, idx) => {
      const t = now + idx * spacingSec;
      // Rich bell spectrum: fundamental + minor third + fifth overtone
      const partials = [
        { mult: 1.0, amp: 0.085, decay: 2.2 },
        { mult: 2.0, amp: 0.032, decay: 1.4 },
        { mult: 2.756, amp: 0.018, decay: 0.8 }
      ];
      for (const p of partials) {
        const osc = this.ctx!.createOscillator();
        const env = this.ctx!.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f * p.mult, t);
        env.gain.setValueAtTime(0.0001, t);
        env.gain.linearRampToValueAtTime(p.amp, t + 0.012);
        env.gain.exponentialRampToValueAtTime(0.0001, t + p.decay);
        osc.connect(env);
        env.connect(this.masterGain!);
        osc.start(t);
        osc.stop(t + p.decay + 0.05);
      }
    });
  }

  public dispose(): void {
    try {
      this.ambientOsc1?.stop();
      this.ambientOsc2?.stop();
      void this.ctx?.close();
    } catch {
      // ignore
    }
  }
}
