import * as THREE from 'three';
import { GearTrain } from '../mechanics/GearTrain.ts';
import { INSTRUMENT_CENTER_Y } from '../rendering/KronosInstrument.ts';

/**
 * Hidden Engineering Diagnostics 3D Overlay (toggled with `D`).
 * Renders pitch circles (d = mN), shaft axes, external mesh contact points,
 * and interference alerts directly in 3D space aligned with the live GearTrain.
 */
export class DiagnosticsOverlay {
  public readonly group = new THREE.Group();
  private gearTrain: GearTrain;
  private visible = false;

  constructor(gearTrain: GearTrain) {
    this.gearTrain = gearTrain;
    this.group.name = 'DIAGNOSTICS_OVERLAY';
    this.group.position.set(0, INSTRUMENT_CENTER_Y, 0);
    this.group.visible = false;
    this.rebuild();
  }

  public isVisible(): boolean {
    return this.visible;
  }

  public setVisible(v: boolean): void {
    this.visible = v;
    this.group.visible = v;
    if (v) this.rebuild();
  }

  public toggle(): boolean {
    this.setVisible(!this.visible);
    return this.visible;
  }

  public rebuild(): void {
    while (this.group.children.length > 0) {
      const child = this.group.children.pop()!;
      this.group.remove(child);
    }

    const report = this.gearTrain.validateIntegrity();
    const pitchMatOk = new THREE.LineBasicMaterial({ color: '#21496C', transparent: true, opacity: 0.9 });
    const pitchMatWarn = new THREE.LineBasicMaterial({ color: '#B33A32', transparent: true, opacity: 0.95 });
    const axisMat = new THREE.LineBasicMaterial({ color: '#C6A66B', transparent: true, opacity: 0.55 });
    const contactMatOk = new THREE.MeshBasicMaterial({ color: '#2D8A56' });
    const contactMatWarn = new THREE.MeshBasicMaterial({ color: '#B33A32' });

    const warnedIds = new Set<string>();
    for (const check of report.meshChecks) {
      if (!check.passed) {
        warnedIds.add(check.parentId);
        warnedIds.add(check.childId);
      }
    }

    for (const node of this.gearTrain.getAllNodes()) {
      const pts: THREE.Vector3[] = [];
      const segs = 64;
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        if (node.axis === 'z') {
          pts.push(
            new THREE.Vector3(
              node.center[0] + Math.cos(a) * node.pitchRadius,
              node.center[1] + Math.sin(a) * node.pitchRadius,
              node.center[2]
            )
          );
        } else {
          pts.push(
            new THREE.Vector3(
              node.center[0] + Math.cos(a) * node.pitchRadius,
              node.center[1],
              node.center[2] - Math.sin(a) * node.pitchRadius
            )
          );
        }
      }
      const circle = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(pts),
        warnedIds.has(node.id) ? pitchMatWarn : pitchMatOk
      );
      this.group.add(circle);

      // Shaft axis hairline
      const axisPts =
        node.axis === 'z'
          ? [
              new THREE.Vector3(node.center[0], node.center[1], node.center[2] - 0.025),
              new THREE.Vector3(node.center[0], node.center[1], node.center[2] + 0.025)
            ]
          : [
              new THREE.Vector3(node.center[0], node.center[1] - 0.02, node.center[2]),
              new THREE.Vector3(node.center[0], node.center[1] + 0.02, node.center[2])
            ];
      this.group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(axisPts), axisMat));
    }

    // Mesh pitch-contact markers between external gear pairs
    const dotGeo = new THREE.SphereGeometry(0.0036, 12, 10);
    for (const check of report.meshChecks) {
      const p = this.gearTrain.getNode(check.parentId);
      const c = this.gearTrain.getNode(check.childId);
      if (!p || !c) continue;
      const frac = p.pitchRadius / (p.pitchRadius + c.pitchRadius);
      const mx = p.center[0] + (c.center[0] - p.center[0]) * frac;
      const my = p.center[1] + (c.center[1] - p.center[1]) * frac;
      const mz = p.center[2] + (c.center[2] - p.center[2]) * frac;
      const marker = new THREE.Mesh(dotGeo, check.passed ? contactMatOk : contactMatWarn);
      marker.position.set(mx, my, mz);
      this.group.add(marker);
    }
  }
}
