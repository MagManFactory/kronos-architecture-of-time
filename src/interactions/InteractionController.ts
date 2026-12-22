import * as THREE from 'three';
import { KronosInstrument } from '../rendering/KronosInstrument.ts';
import { CameraRig } from '../cameras/CameraRig.ts';

export interface InteractionCallbacks {
  onSelectPart: (partId: string | null) => void;
  onUserActivity: () => void;
  onKeyCommand: (key: string, shiftKey: boolean, ctrlKey: boolean) => void;
}

/**
 * Handles 3D raycast component selection, double-click camera focus, touch taps,
 * and keyboard shortcuts (with optional Kiosk keyboard lock).
 */
export class InteractionController {
  private domElement: HTMLElement;
  private camera: THREE.Camera;
  private instrument: KronosInstrument;
  private cameraRig: CameraRig;
  private callbacks: InteractionCallbacks;

  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private pointerDownPos = { x: 0, y: 0 };
  private keyboardLocked = false;

  private boundPointerDown: (e: PointerEvent) => void;
  private boundPointerUp: (e: PointerEvent) => void;
  private boundPointerMove: (e: PointerEvent) => void;
  private boundDblClick: (e: MouseEvent) => void;
  private boundKeyDown: (e: KeyboardEvent) => void;

  constructor(
    domElement: HTMLElement,
    camera: THREE.Camera,
    instrument: KronosInstrument,
    cameraRig: CameraRig,
    callbacks: InteractionCallbacks
  ) {
    this.domElement = domElement;
    this.camera = camera;
    this.instrument = instrument;
    this.cameraRig = cameraRig;
    this.callbacks = callbacks;

    this.boundPointerDown = this.onPointerDown.bind(this);
    this.boundPointerUp = this.onPointerUp.bind(this);
    this.boundPointerMove = this.onPointerMove.bind(this);
    this.boundDblClick = this.onDblClick.bind(this);
    this.boundKeyDown = this.onKeyDown.bind(this);

    domElement.addEventListener('pointerdown', this.boundPointerDown);
    domElement.addEventListener('pointerup', this.boundPointerUp);
    domElement.addEventListener('pointermove', this.boundPointerMove);
    domElement.addEventListener('dblclick', this.boundDblClick);
    window.addEventListener('keydown', this.boundKeyDown);
  }

  public setKeyboardLocked(locked: boolean): void {
    this.keyboardLocked = locked;
  }

  private pickPartId(clientX: number, clientY: number): string | null {
    const rect = this.domElement.getBoundingClientRect();
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObject(this.instrument.instrumentCore, true);
    for (const hit of hits) {
      if (!hit.object.visible) continue;
      // Ignore invisible/transparent optical glass when clicking through to internal gears/hands!
      const pid = hit.object.userData?.partId as string | undefined;
      if (pid === 'enclosure_front_glass' || pid === 'enclosure_rear_glass') {
        continue;
      }
      if (pid && this.instrument.getPart(pid)) {
        return pid;
      }
    }
    return null;
  }

  private onPointerDown(e: PointerEvent): void {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
    this.callbacks.onUserActivity();
  }

  private onPointerMove(e: PointerEvent): void {
    this.callbacks.onUserActivity();
    if (e.buttons !== 0) return;
    const pid = this.pickPartId(e.clientX, e.clientY);
    this.domElement.style.cursor = pid ? 'pointer' : 'grab';
  }

  private onPointerUp(e: PointerEvent): void {
    const dx = e.clientX - this.pointerDownPos.x;
    const dy = e.clientY - this.pointerDownPos.y;
    if (Math.hypot(dx, dy) > 6) return; // Was an orbit drag, not a click/tap

    const pid = this.pickPartId(e.clientX, e.clientY);
    this.callbacks.onSelectPart(pid);
    if (pid) {
      const bounds = this.instrument.getPartWorldBounds(pid);
      if (bounds) {
        this.cameraRig.focusOnSphere(bounds.center, bounds.radius, 1.05);
      }
    }
  }

  private onDblClick(e: MouseEvent): void {
    this.callbacks.onUserActivity();
    const pid = this.pickPartId(e.clientX, e.clientY);
    if (pid) {
      this.callbacks.onSelectPart(pid);
      const bounds = this.instrument.getPartWorldBounds(pid);
      if (bounds) {
        this.cameraRig.focusOnSphere(bounds.center, Math.max(0.06, bounds.radius * 0.72), 0.9);
      }
    } else {
      this.cameraRig.flyToPreset('home', 1.1);
    }
  }

  private onKeyDown(e: KeyboardEvent): void {
    // Allow typing freely inside date/birth-date inputs
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') {
      if (e.key !== 'Escape') return;
    }

    // Hidden Admin Panel chord works even in Kiosk Mode (Ctrl+Shift+A)
    if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'a') {
      e.preventDefault();
      this.callbacks.onKeyCommand('ADMIN', true, true);
      return;
    }

    if (this.keyboardLocked) return;

    this.callbacks.onUserActivity();
    const key = e.key === ' ' ? 'Space' : e.key;
    this.callbacks.onKeyCommand(key, e.shiftKey, e.ctrlKey);
  }

  public dispose(): void {
    this.domElement.removeEventListener('pointerdown', this.boundPointerDown);
    this.domElement.removeEventListener('pointerup', this.boundPointerUp);
    this.domElement.removeEventListener('pointermove', this.boundPointerMove);
    this.domElement.removeEventListener('dblclick', this.boundDblClick);
    window.removeEventListener('keydown', this.boundKeyDown);
  }
}
