/**
 * Pure mathematical involute spur gear, escape wheel, and ratchet profile generator.
 * Completely independent of Three.js so profiles can be verified in headless Node tests.
 */

export interface Point2D {
  x: number;
  y: number;
}

export interface GearProfileParams {
  teeth: number;
  module: number; // meters
  pressureAngleDeg?: number; // standard 20 deg
  profileShift?: number;
  backlashFactor?: number; // small clearance fraction of circular pitch
  isEscapeWheel?: boolean;
  isRatchet?: boolean;
  samplesPerFlank?: number;
}

export interface GearProfile2D {
  outerContour: Point2D[];
  pitchRadius: number;
  baseRadius: number;
  addendumRadius: number;
  dedendumRadius: number;
  boreRadius: number;
  rimInnerRadius: number;
  hubOuterRadius: number;
}

const TWO_PI = Math.PI * 2;

export function involutePoint(baseRadius: number, t: number): Point2D {
  const cosT = Math.cos(t);
  const sinT = Math.sin(t);
  return {
    x: baseRadius * (cosT + t * sinT),
    y: baseRadius * (sinT - t * cosT)
  };
}

export function involuteAngle(baseRadius: number, r: number): number {
  if (r <= baseRadius) return 0;
  const alpha = Math.acos(Math.min(1, baseRadius / r));
  return Math.tan(alpha) - alpha;
}

/**
 * Generates an accurate closed 2D involute spur gear contour (or specialized club-tooth
 * Swiss escape wheel / sawtooth ratchet wheel) centered at (0, 0).
 */
export function computeGearProfile2D(params: GearProfileParams): GearProfile2D {
  const N = Math.max(6, Math.round(params.teeth));
  const m = params.module;
  const alphaDeg = params.pressureAngleDeg ?? 20;
  const alpha = (alphaDeg * Math.PI) / 180;
  const backlash = params.backlashFactor ?? 0.025;
  const samples = params.samplesPerFlank ?? (N > 60 ? 3 : 5);

  const pitchRadius = (m * N) / 2;
  const baseRadius = pitchRadius * Math.cos(alpha);
  const addendum = params.isEscapeWheel ? 1.35 * m : 1.0 * m;
  const dedendum = params.isEscapeWheel ? 1.45 * m : 1.25 * m;
  const addendumRadius = pitchRadius + addendum;
  const dedendumRadius = Math.max(m * 1.4, pitchRadius - dedendum);

  const boreRadius = Math.max(m * 0.75, Math.min(pitchRadius * 0.16, 0.009));
  const hubOuterRadius = Math.min(dedendumRadius * 0.85, boreRadius * 2.15);
  const rimInnerRadius = Math.max(hubOuterRadius * 1.08, dedendumRadius - Math.max(m * 2.1, pitchRadius * 0.14));

  const contour: Point2D[] = [];
  const pitchStep = TWO_PI / N;

  if (params.isEscapeWheel) {
    // Classic Swiss deadbeat/recoil club-tooth escape wheel with swept-forward impulse faces
    for (let i = 0; i < N; i++) {
      const a0 = i * pitchStep;
      const rRoot = dedendumRadius;
      const rMid = pitchRadius + 0.25 * m;
      const rTip = addendumRadius;

      const pts: [number, number][] = [
        [rRoot, a0 - pitchStep * 0.44],
        [rRoot, a0 - pitchStep * 0.24],
        [rMid, a0 - pitchStep * 0.06],
        [rTip, a0 + pitchStep * 0.16],
        [rTip * 0.992, a0 + pitchStep * 0.28],
        [rMid, a0 + pitchStep * 0.13],
        [rRoot, a0 + pitchStep * 0.24]
      ];
      for (const [r, a] of pts) {
        contour.push({ x: r * Math.cos(a), y: r * Math.sin(a) });
      }
    }
    return {
      outerContour: contour,
      pitchRadius,
      baseRadius,
      addendumRadius,
      dedendumRadius,
      boreRadius,
      rimInnerRadius,
      hubOuterRadius
    };
  }

  if (params.isRatchet) {
    // Asymmetric sawtooth winding ratchet wheel engaging the retaining click
    for (let i = 0; i < N; i++) {
      const a0 = i * pitchStep;
      const pts: [number, number][] = [
        [dedendumRadius, a0],
        [addendumRadius, a0 + pitchStep * 0.14],
        [addendumRadius * 0.995, a0 + pitchStep * 0.24],
        [dedendumRadius, a0 + pitchStep * 0.88]
      ];
      for (const [r, a] of pts) {
        contour.push({ x: r * Math.cos(a), y: r * Math.sin(a) });
      }
    }
    return {
      outerContour: contour,
      pitchRadius,
      baseRadius,
      addendumRadius,
      dedendumRadius,
      boreRadius,
      rimInnerRadius,
      hubOuterRadius
    };
  }

  // Standard involute spur tooth profile
  const halfToothAngleAtPitch = (Math.PI / (2 * N)) * (1 - backlash);
  const invAlpha = Math.tan(alpha) - alpha;
  const halfToothAngleAtBase = halfToothAngleAtPitch + invAlpha;

  const rStart = Math.max(baseRadius, dedendumRadius);
  const tStart = rStart > baseRadius ? Math.sqrt((rStart / baseRadius) ** 2 - 1) : 0;
  const tEnd = Math.sqrt((addendumRadius / baseRadius) ** 2 - 1);

  for (let i = 0; i < N; i++) {
    const toothCenter = i * pitchStep;

    // Root fillet before right flank
    const rootAngleStart = toothCenter - pitchStep * 0.5 + (pitchStep * 0.04);
    contour.push({
      x: dedendumRadius * Math.cos(rootAngleStart),
      y: dedendumRadius * Math.sin(rootAngleStart)
    });

    if (dedendumRadius < baseRadius) {
      const underAngle = toothCenter - halfToothAngleAtBase;
      contour.push({
        x: dedendumRadius * Math.cos(underAngle),
        y: dedendumRadius * Math.sin(underAngle)
      });
    }

    // Rising involute flank (from dedendum/base to tip)
    for (let s = 0; s <= samples; s++) {
      const t = tStart + (tEnd - tStart) * (s / samples);
      const r = baseRadius * Math.sqrt(1 + t * t);
      const phi = t - Math.atan(t);
      const angle = toothCenter - halfToothAngleAtBase + phi;
      contour.push({ x: r * Math.cos(angle), y: r * Math.sin(angle) });
    }

    // Falling involute flank (from tip back to base/dedendum)
    for (let s = samples; s >= 0; s--) {
      const t = tStart + (tEnd - tStart) * (s / samples);
      const r = baseRadius * Math.sqrt(1 + t * t);
      const phi = t - Math.atan(t);
      const angle = toothCenter + halfToothAngleAtBase - phi;
      contour.push({ x: r * Math.cos(angle), y: r * Math.sin(angle) });
    }

    if (dedendumRadius < baseRadius) {
      const underAngleRight = toothCenter + halfToothAngleAtBase;
      contour.push({
        x: dedendumRadius * Math.cos(underAngleRight),
        y: dedendumRadius * Math.sin(underAngleRight)
      });
    }
  }

  return {
    outerContour: contour,
    pitchRadius,
    baseRadius,
    addendumRadius,
    dedendumRadius,
    boreRadius,
    rimInnerRadius,
    hubOuterRadius
  };
}

/**
 * Verifies that two externally meshing gear profiles placed at centerDistance
 * have proper engagement depth without root-to-tip bottoming collision.
 */
export function checkMeshClearance(
  gearA: Pick<GearProfile2D, 'pitchRadius' | 'addendumRadius' | 'dedendumRadius'>,
  gearB: Pick<GearProfile2D, 'pitchRadius' | 'addendumRadius' | 'dedendumRadius'>,
  centerDistance: number
): { clearanceAtoB: number; clearanceBtoA: number; hasInterference: boolean } {
  const clearanceAtoB = centerDistance - (gearA.addendumRadius + gearB.dedendumRadius);
  const clearanceBtoA = centerDistance - (gearB.addendumRadius + gearA.dedendumRadius);
  // Standard radial clearance is 0.25 * m > 0; negative means tip hits root circle
  const hasInterference = clearanceAtoB < -1e-6 || clearanceBtoA < -1e-6;
  return { clearanceAtoB, clearanceBtoA, hasInterference };
}
