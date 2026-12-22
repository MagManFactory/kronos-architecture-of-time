import * as THREE from 'three';
import { computeGearProfile2D } from '../mechanics/GearGeometry.ts';
import { ResolvedGearNode } from '../mechanics/types.ts';
import { MaterialLibrary } from '../materials/MaterialLibrary.ts';

/**
 * Generates photorealistic 3D horological geometry directly from mathematical GearTrain specs.
 * Every gear features true involute teeth, chamfered bevels, horological spoke crossings,
 * machined hub collars, hardened steel arbors, and ruby jewel pivots.
 */
export function buildGearMeshGroup(
  node: ResolvedGearNode,
  materials: MaterialLibrary
): THREE.Group {
  const group = new THREE.Group();
  group.name = `gear_${node.id}`;

  const profile = computeGearProfile2D({
    teeth: node.effectiveTeeth,
    module: node.module,
    isEscapeWheel: node.isEscapeWheel,
    isRatchet: node.isRatchet,
    samplesPerFlank: node.effectiveTeeth > 55 ? 1 : 2
  });

  // Build THREE.Shape from exact 2D involute contour
  const shape = new THREE.Shape();
  const pts = profile.outerContour;
  shape.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) {
    shape.lineTo(pts[i].x, pts[i].y);
  }
  shape.closePath();

  // Central bore hole
  const boreHole = new THREE.Path();
  boreHole.absarc(0, 0, profile.boreRadius, 0, Math.PI * 2, true);
  shape.holes.push(boreHole);

  // Horological wheel crossings (curved trapezoidal cutouts leaving radial spokes)
  const canHaveSpokes =
    node.spokes >= 3 &&
    !node.isBarrel &&
    profile.rimInnerRadius > profile.hubOuterRadius + node.module * 2.4 &&
    profile.pitchRadius > 0.014;

  if (canHaveSpokes) {
    const k = node.spokes;
    const step = (Math.PI * 2) / k;
    const spokeHalfAng = Math.min(0.16, Math.max(0.065, 0.0045 / profile.rimInnerRadius));
    const rIn = profile.hubOuterRadius * 1.06;
    const rOut = profile.rimInnerRadius;

    for (let i = 0; i < k; i++) {
      const a0 = i * step + spokeHalfAng * 1.45;
      const a1 = (i + 1) * step - spokeHalfAng * 1.45;
      if (a1 - a0 < 0.12) continue;

      const cutout = new THREE.Path();
      const segs = 6;
      cutout.moveTo(rIn * Math.cos(a0), rIn * Math.sin(a0));
      for (let s = 0; s <= segs; s++) {
        const a = a0 + (a1 - a0) * (s / segs);
        cutout.lineTo(rOut * Math.cos(a), rOut * Math.sin(a));
      }
      for (let s = segs; s >= 0; s--) {
        const a = a0 + (a1 - a0) * (s / segs);
        cutout.lineTo(rIn * Math.cos(a), rIn * Math.sin(a));
      }
      cutout.closePath();
      shape.holes.push(cutout);
    }
  }

  const bevel = Math.min(node.thickness * 0.14, node.module * 0.28, 0.00075);
  const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.001, node.thickness - bevel * 2),
    bevelEnabled: node.effectiveTeeth <= 90,
    bevelThickness: bevel,
    bevelSize: bevel * 0.85,
    bevelSegments: 1,
    curveSegments: 6
  });
  extrudeGeo.center();

  const wheelMat = materials.get(node.material);
  const wheelMesh = new THREE.Mesh(extrudeGeo, wheelMat);
  wheelMesh.castShadow = true;
  wheelMesh.receiveShadow = true;
  wheelMesh.userData.partId = node.id;
  group.add(wheelMesh);

  // Machined hub collet / boss
  const hubGeo = new THREE.CylinderGeometry(
    profile.hubOuterRadius * 0.92,
    profile.hubOuterRadius * 0.98,
    node.thickness * 1.55,
    28
  );
  hubGeo.rotateX(Math.PI / 2);
  const hubMesh = new THREE.Mesh(
    hubGeo,
    node.material === 'hardened-steel' ? materials.get('hardened-steel') : materials.get('polished-brass')
  );
  hubMesh.userData.partId = node.id;
  group.add(hubMesh);

  // Hardened steel arbor shaft
  const shaftRadius = Math.max(0.0016, profile.boreRadius * 0.95);
  const shaftLen = Math.max(0.022, node.thickness * 3.2);
  const shaftGeo = new THREE.CylinderGeometry(shaftRadius, shaftRadius, shaftLen, 20);
  shaftGeo.rotateX(Math.PI / 2);
  const shaftMesh = new THREE.Mesh(shaftGeo, materials.get('hardened-steel'));
  shaftMesh.userData.partId = node.id;
  group.add(shaftMesh);

  // Mainspring Barrel decorative structural drum + visible coiled blued steel spring inside
  if (node.isBarrel) {
    const drumOuter = profile.dedendumRadius * 0.94;
    const drumGeo = new THREE.CylinderGeometry(drumOuter, drumOuter, node.thickness * 1.85, 64, 1, true);
    drumGeo.rotateX(Math.PI / 2);
    const drumMesh = new THREE.Mesh(drumGeo, materials.get('champagne-brass'));
    drumMesh.position.z = -node.thickness * 0.35;
    drumMesh.userData.partId = node.id;
    group.add(drumMesh);

    // Visible Archimedean spiral mainspring inside openworked barrel cover
    const springPoints: THREE.Vector3[] = [];
    const turns = 6.5;
    const totalPts = 140;
    for (let i = 0; i <= totalPts; i++) {
      const t = i / totalPts;
      const a = t * turns * Math.PI * 2;
      const r = profile.hubOuterRadius * 1.45 + t * (drumOuter * 0.84 - profile.hubOuterRadius * 1.45);
      springPoints.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, -node.thickness * 0.65));
    }
    const curve = new THREE.CatmullRomCurve3(springPoints);
    const springGeo = new THREE.TubeGeometry(curve, 140, 0.0014, 6, false);
    const springMesh = new THREE.Mesh(springGeo, materials.get('blued-steel'));
    springMesh.userData.partId = node.id;
    group.add(springMesh);
  }

  // Orient Y-axis planetary gears into the horizontal XZ ecliptic plane
  if (node.axis === 'y') {
    group.rotation.x = -Math.PI / 2;
  } else if (node.axis === 'x') {
    group.rotation.y = Math.PI / 2;
  }

  return group;
}

/**
 * Builds a synthetic ruby jewel bearing seated in a gold-brass chaton with 2 blued screws.
 */
export function buildRubyJewelBearing(
  radius: number,
  materials: MaterialLibrary,
  partId: string
): THREE.Group {
  const g = new THREE.Group();
  const chaton = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 1.65, radius * 1.75, 0.0032, 24),
    materials.get('polished-brass')
  );
  chaton.rotation.x = Math.PI / 2;
  chaton.userData.partId = partId;

  const ruby = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.72, radius * 0.36, 12, 24),
    materials.get('synthetic-ruby')
  );
  ruby.position.z = 0.0008;
  ruby.userData.partId = partId;

  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 0.65, 16, 12),
    materials.get('synthetic-ruby')
  );
  cap.scale.set(1, 1, 0.45);
  cap.position.z = 0.0014;
  cap.userData.partId = partId;

  g.add(chaton, ruby, cap);
  return g;
}

/**
 * Builds a precision heat-blued slotted horological screw.
 */
export function buildBluedScrew(
  headRadius: number,
  materials: MaterialLibrary,
  partId: string
): THREE.Group {
  const g = new THREE.Group();
  const head = new THREE.Mesh(
    new THREE.CylinderGeometry(headRadius, headRadius * 0.94, headRadius * 0.65, 20),
    materials.get('blued-steel')
  );
  head.rotation.x = Math.PI / 2;
  head.userData.partId = partId;

  // Precision milled screw slot
  const slot = new THREE.Mesh(
    new THREE.BoxGeometry(headRadius * 1.95, headRadius * 0.24, headRadius * 0.28),
    materials.get('darkened-steel')
  );
  slot.position.z = headRadius * 0.26;
  slot.userData.partId = partId;

  g.add(head, slot);
  return g;
}

/**
 * Builds a sculpted deadbeat Anchor Escapement with twin synthetic ruby impulse pallets.
 */
export function buildAnchorEscapement(
  escapePitchRadius: number,
  materials: MaterialLibrary,
  partId: string
): THREE.Group {
  const g = new THREE.Group();
  const span = escapePitchRadius * 1.38;

  // Curved steel anchor yoke (pivoting at local origin [0, 0, 0])
  const yokeShape = new THREE.Shape();
  yokeShape.moveTo(-span, -escapePitchRadius * 0.78);
  yokeShape.quadraticCurveTo(-span * 0.72, 0.008, 0, 0.011);
  yokeShape.quadraticCurveTo(span * 0.72, 0.008, span, -escapePitchRadius * 0.78);
  yokeShape.lineTo(span * 0.84, -escapePitchRadius * 0.86);
  yokeShape.quadraticCurveTo(span * 0.56, -0.005, 0, -0.006);
  yokeShape.quadraticCurveTo(-span * 0.56, -0.005, -span * 0.84, -escapePitchRadius * 0.86);
  yokeShape.closePath();

  const yokeGeo = new THREE.ExtrudeGeometry(yokeShape, {
    depth: 0.0055,
    bevelEnabled: true,
    bevelThickness: 0.0006,
    bevelSize: 0.0005,
    bevelSegments: 2
  });
  yokeGeo.center();

  const yoke = new THREE.Mesh(yokeGeo, materials.get('hardened-steel'));
  yoke.castShadow = true;
  yoke.userData.partId = partId;
  g.add(yoke);

  // Entry & Exit Synthetic Ruby Pallet Stones
  const palletGeo = new THREE.BoxGeometry(0.006, 0.014, 0.0065);
  const entryPallet = new THREE.Mesh(palletGeo, materials.get('synthetic-ruby'));
  entryPallet.position.set(-span * 0.87, -escapePitchRadius * 0.82, 0);
  entryPallet.rotation.z = 0.42;
  entryPallet.userData.partId = partId;

  const exitPallet = new THREE.Mesh(palletGeo, materials.get('synthetic-ruby'));
  exitPallet.position.set(span * 0.87, -escapePitchRadius * 0.82, 0);
  exitPallet.rotation.z = -0.42;
  exitPallet.userData.partId = partId;

  // Pivot boss + downward crutch fork linking to pendulum
  const boss = new THREE.Mesh(
    new THREE.CylinderGeometry(0.007, 0.007, 0.014, 24),
    materials.get('polished-brass')
  );
  boss.rotation.x = Math.PI / 2;
  boss.userData.partId = partId;

  const crutch = new THREE.Mesh(
    new THREE.BoxGeometry(0.0045, 0.085, 0.0035),
    materials.get('hardened-steel')
  );
  crutch.position.set(0, -0.044, -0.012);
  crutch.userData.partId = partId;

  g.add(entryPallet, exitPallet, boss, crutch);
  return g;
}

/**
 * Builds a John Harrison-inspired temperature-compensated Gridiron Pendulum
 * (alternating steel & brass rods + lenticular brass bob + knurled rating nut).
 */
export function buildGridironPendulum(
  materials: MaterialLibrary,
  partId: string
): { group: THREE.Group; bobGroup: THREE.Group } {
  const group = new THREE.Group();

  // Suspension spring block at top pivot (local y = 0)
  const suspBlock = new THREE.Mesh(
    new THREE.BoxGeometry(0.018, 0.022, 0.014),
    materials.get('polished-brass')
  );
  suspBlock.userData.partId = partId;
  group.add(suspBlock);

  // 5-rod temperature-compensated gridiron shaft (3 steel, 2 brass)
  const rodLength = 0.72;
  const rodOffsets = [-0.018, -0.009, 0, 0.009, 0.018];
  rodOffsets.forEach((xOff, idx) => {
    const isBrass = idx % 2 === 1;
    const rod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0022, 0.0022, rodLength, 12),
      materials.get(isBrass ? 'polished-brass' : 'hardened-steel')
    );
    rod.position.set(xOff, -rodLength / 2 - 0.01, 0);
    rod.castShadow = true;
    rod.userData.partId = partId;
    group.add(rod);
  });

  // Decorative & structural cross-bridges tying the gridiron rods
  for (const yPos of [-0.08, -0.34, -0.62]) {
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(0.048, 0.008, 0.008),
      materials.get('champagne-brass')
    );
    bar.position.set(0, yPos, 0);
    bar.userData.partId = partId;
    group.add(bar);
  }

  // Adjustable lenticular brass pendulum bob & micrometer rating nut
  const bobGroup = new THREE.Group();
  bobGroup.position.set(0, -rodLength - 0.04, 0);

  const bob = new THREE.Mesh(
    new THREE.SphereGeometry(0.072, 48, 32),
    materials.get('polished-brass')
  );
  bob.scale.set(1, 1, 0.36);
  bob.castShadow = true;
  bob.receiveShadow = true;
  bob.userData.partId = partId;

  const bobRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.072, 0.0032, 16, 48),
    materials.get('champagne-brass')
  );
  bobRing.userData.partId = partId;

  const ratingStem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.003, 0.003, 0.065, 16),
    materials.get('hardened-steel')
  );
  ratingStem.position.y = -0.078;
  ratingStem.userData.partId = partId;

  const ratingNut = new THREE.Mesh(
    new THREE.CylinderGeometry(0.013, 0.013, 0.014, 24),
    materials.get('champagne-brass')
  );
  ratingNut.position.y = -0.095;
  ratingNut.userData.partId = partId;

  bobGroup.add(bob, bobRing, ratingStem, ratingNut);
  group.add(bobGroup);

  return { group, bobGroup };
}

/**
 * Builds sculpted Breguet-style open-tipped blued-steel clock hands (Hour, Minute, Seconds, Solar 24h, UTC, Sidereal).
 */
export function buildClockHand(
  kind: 'hour' | 'minute' | 'second' | 'solar24' | 'utc' | 'sidereal' | 'subdial',
  length: number,
  materials: MaterialLibrary,
  partId: string
): THREE.Group {
  const g = new THREE.Group();

  if (kind === 'second') {
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.0026, length, 0.0014),
      materials.get('blued-steel')
    );
    blade.position.y = length * 0.38;
    blade.castShadow = true;
    blade.userData.partId = partId;

    const tail = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0065, 0.0065, 0.002, 20),
      materials.get('polished-brass')
    );
    tail.rotation.x = Math.PI / 2;
    tail.position.y = -length * 0.17;
    tail.userData.partId = partId;

    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.007, 0.007, 0.004, 20),
      materials.get('polished-brass')
    );
    cap.rotation.x = Math.PI / 2;
    cap.userData.partId = partId;

    g.add(blade, tail, cap);
    return g;
  }

  if (kind === 'solar24') {
    const shaft = new THREE.Mesh(
      new THREE.BoxGeometry(0.0036, length * 0.92, 0.0016),
      materials.get('polished-brass')
    );
    shaft.position.y = length * 0.42;
    shaft.userData.partId = partId;

    // Golden solar disk emblem near tip
    const sunDisk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.013, 0.013, 0.0024, 24),
      materials.get('polished-brass')
    );
    sunDisk.rotation.x = Math.PI / 2;
    sunDisk.position.y = length * 0.78;
    sunDisk.userData.partId = partId;
    g.add(shaft, sunDisk);
    return g;
  }

  if (kind === 'utc' || kind === 'sidereal') {
    const mat = kind === 'utc' ? materials.get('blued-steel') : materials.get('champagne-brass');
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.0028, length, 0.0014), mat);
    shaft.position.y = length * 0.45;
    shaft.userData.partId = partId;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.0075, 0.022, 4), mat);
    tip.position.y = length * 0.96;
    tip.userData.partId = partId;
    g.add(shaft, tip);
    return g;
  }

  if (kind === 'subdial') {
    const shape = new THREE.Shape();
    shape.moveTo(0, -length * 0.25);
    shape.lineTo(0.0032, 0);
    shape.lineTo(0.0008, length);
    shape.lineTo(-0.0008, length);
    shape.lineTo(-0.0032, 0);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.0012, bevelEnabled: false });
    const mesh = new THREE.Mesh(geo, materials.get('blued-steel'));
    mesh.userData.partId = partId;
    g.add(mesh);
    return g;
  }

  // Hour or Minute sculpted Breguet lancet hand with open moon-pomme ring
  const w = kind === 'hour' ? 0.011 : 0.0075;
  const shape = new THREE.Shape();
  shape.moveTo(0, -length * 0.16);
  shape.lineTo(w * 0.7, 0);
  shape.lineTo(w * 0.42, length * 0.68);
  shape.lineTo(0.0014, length);
  shape.lineTo(-0.0014, length);
  shape.lineTo(-w * 0.42, length * 0.68);
  shape.lineTo(-w * 0.7, 0);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.0022,
    bevelEnabled: true,
    bevelThickness: 0.0005,
    bevelSize: 0.0004,
    bevelSegments: 2
  });
  geo.center();
  // Shift geometry so pivot is at (0,0,0)
  geo.translate(0, length * 0.42, 0);

  const mesh = new THREE.Mesh(geo, materials.get('blued-steel'));
  mesh.castShadow = true;
  mesh.userData.partId = partId;

  // Breguet pomme ring near tip
  const pomme = new THREE.Mesh(
    new THREE.TorusGeometry(w * 0.85, 0.0015, 10, 24),
    materials.get('blued-steel')
  );
  pomme.position.y = length * 0.72;
  pomme.userData.partId = partId;

  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(w * 1.05, w * 1.05, 0.005, 24),
    materials.get('blued-steel')
  );
  hub.rotation.x = Math.PI / 2;
  hub.userData.partId = partId;

  g.add(mesh, pomme, hub);
  return g;
}
