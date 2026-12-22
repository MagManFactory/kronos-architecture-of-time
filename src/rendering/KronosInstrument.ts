import * as THREE from 'three';
import { AssemblyId, EducationContent, MaterialKind } from '../mechanics/types.ts';
import { GearTrain } from '../mechanics/GearTrain.ts';
import { SimulationFrame } from '../simulation/SimulationController.ts';
import { PLANET_CATALOG, PlanetKey } from '../astronomy/AstronomyEngine.ts';
import { MaterialLibrary } from '../materials/MaterialLibrary.ts';
import {
  createCelestialBodyTexture,
  createSaturnRingTexture
} from '../materials/ProceduralTextures.ts';
import {
  buildGearMeshGroup,
  buildRubyJewelBearing,
  buildBluedScrew,
  buildAnchorEscapement,
  buildGridironPendulum,
  buildClockHand
} from './GearMeshFactory.ts';

export interface InspectablePart {
  id: string;
  code: string;
  name: string;
  assembly: AssemblyId;
  material: string;
  object: THREE.Object3D;
  homePos: THREE.Vector3;
  explodeOffset: THREE.Vector3;
  explodeStage: number; // 1..9 in the 8-second choreographed disassembly
  teeth?: number;
  moduleMm?: number;
  pitchDiameterMm?: number;
  rpm?: number;
  connectedTo: string;
  purpose: string;
  education: EducationContent;
  /** True if part belongs to primary mechanical power pathway (highlighted in X-Ray mode) */
  isPowerPath?: boolean;
}

interface PlanetVisualRig {
  key: PlanetKey;
  pivotGroup: THREE.Group;
  armGroup: THREE.Group;
  armBar: THREE.Mesh;
  armStem: THREE.Mesh;
  planetHolder: THREE.Group;
  planetMesh: THREE.Mesh;
  ghostMarker: THREE.Mesh;
  orbitRing: THREE.LineLoop;
  axisLine: THREE.Line;
  tubeRadius: number;
  baseY: number;
  moonPivot?: THREE.Group;
  moonMesh?: THREE.Mesh;
}

export const INSTRUMENT_CENTER_Y = 1.24; // 90cm clock centered at 1.24m atop architectural pedestal

/**
 * Smoothstep quintic easing for precision, zero-bounce museum mechanical choreography.
 */
function smootherstep(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x * x * x * (x * (x * 6 - 15) + 10);
}

/**
 * Complete 3D Assembly of KRONOS — The Architecture of Time.
 * Contains all 6 Principal Assemblies and 130+ individually selectable, inspectable,
 * and choreographed-explode mechanical components.
 */
export class KronosInstrument {
  public readonly root = new THREE.Group();
  public readonly instrumentCore = new THREE.Group(); // centered at [0, INSTRUMENT_CENTER_Y, 0]
  public readonly orreryGroup = new THREE.Group();
  public readonly astronomyExtrasGroup = new THREE.Group();

  private materials: MaterialLibrary;
  private gearTrain: GearTrain;

  private partsMap: Map<string, InspectablePart> = new Map();
  private gearVisuals: Map<string, THREE.Group> = new Map();
  private planetRigs: Map<PlanetKey, PlanetVisualRig> = new Map();

  // Animated sub-assemblies
  private anchorGroup!: THREE.Group;
  private pendulumGroup!: THREE.Group;
  private pendulumBobGroup!: THREE.Group;
  private clickPivot!: THREE.Group;
  private windingCrownGroup!: THREE.Group;
  private frontGlassGroup!: THREE.Group;
  private rearGlassGroup!: THREE.Group;

  // Dial hands & rings
  private hourHand!: THREE.Group;
  private minuteHand!: THREE.Group;
  private secondHand!: THREE.Group;
  private solar24Hand!: THREE.Group;
  private utcHand!: THREE.Group;
  private siderealHand!: THREE.Group;
  private zodiacRingMesh!: THREE.Mesh;
  private daylightMaskMesh!: THREE.Mesh;
  private eotHand!: THREE.Group;
  private weekdayHand!: THREE.Group;
  private powerReserveHand!: THREE.Group;
  private dateHand!: THREE.Group;
  private monthHand!: THREE.Group;
  private leapHand!: THREE.Group;
  private grandLeverGroup!: THREE.Group;
  private centuryWheelMesh!: THREE.Mesh;
  private moonSphereMesh!: THREE.Mesh;
  private moonTerminatorLight!: THREE.DirectionalLight;
  private sunMesh!: THREE.Mesh;
  private sunPointLight!: THREE.PointLight;

  // Mechanical vs Astronomical comparison ghost hands on dial
  private ghostLunarHand!: THREE.Group;
  private ghostSolarHand!: THREE.Group;

  // Selection & isolation state
  private selectedPartId: string | null = null;
  private originalMaterials: Map<THREE.Mesh, THREE.Material | THREE.Material[]> = new Map();
  private isolatedAssembly: AssemblyId | 'all' = 'all';
  private heliocentricView = true;

  constructor(gearTrain: GearTrain, materials: MaterialLibrary) {
    this.gearTrain = gearTrain;
    this.materials = materials;

    this.root.name = 'KRONOS_ROOT';
    this.instrumentCore.name = 'KRONOS_INSTRUMENT_CORE';
    this.instrumentCore.position.set(0, INSTRUMENT_CENTER_Y, 0);
    this.root.add(this.instrumentCore);

    this.orreryGroup.name = 'ASSEMBLY_B_ORRERY';
    this.instrumentCore.add(this.orreryGroup);

    this.astronomyExtrasGroup.name = 'ASTRONOMY_OVERLAY_EXTRAS';
    this.orreryGroup.add(this.astronomyExtrasGroup);

    this.buildAssemblyF_EnclosureAndPedestal();
    this.buildAssemblyC_MechanicalMovement();
    this.buildAssemblyA_CelestialDial();
    this.buildAssemblyD_LunarMechanism();
    this.buildAssemblyE_PerpetualCalendar();
    this.buildAssemblyB_PlanetaryOrrery();
  }

  private registerPart(part: InspectablePart): void {
    this.partsMap.set(part.id, part);
    part.object.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.userData.partId = part.id;
      }
    });
  }

  public getPart(id: string): InspectablePart | undefined {
    return this.partsMap.get(id);
  }

  public getAllParts(): InspectablePart[] {
    return Array.from(this.partsMap.values());
  }

  public getPartCount(): number {
    return this.partsMap.size;
  }

  public setHeliocentric(helio: boolean): void {
    this.heliocentricView = helio;
  }

  public isHeliocentric(): boolean {
    return this.heliocentricView;
  }

  /**
   * Rebuilds dynamic gears after Watchmaker Mode changes a tooth count or swaps the lunar train.
   */
  public rebuildGearMeshes(): void {
    for (const [id, meshGroup] of this.gearVisuals.entries()) {
      meshGroup.parent?.remove(meshGroup);
      this.partsMap.delete(id);
    }
    this.gearVisuals.clear();
    this.populateGearTrainMeshes();
  }

  // ===========================================================================
  // ASSEMBLY F — STRUCTURAL ENCLOSURE, PEDESTAL, GLASS & WINDING CROWN
  // ===========================================================================
  private buildAssemblyF_EnclosureAndPedestal(): void {
    const R = 0.45; // 90 cm exact instrument diameter!

    // 1. Satin-black anodized architectural pedestal with open gallery frame for pendulum
    const pedGroup = new THREE.Group();
    pedGroup.position.set(0, -INSTRUMENT_CENTER_Y, 0); // Floor y = 0

    // Base plinth slab
    const basePlinth = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.45, 0.055, 64),
      this.materials.get('anodized-black')
    );
    basePlinth.position.y = 0.045;
    basePlinth.castShadow = true;
    basePlinth.receiveShadow = true;
    pedGroup.add(basePlinth);

    const baseBrassTrim = new THREE.Mesh(
      new THREE.TorusGeometry(0.435, 0.0055, 16, 64),
      this.materials.get('champagne-brass')
    );
    baseBrassTrim.rotation.x = Math.PI / 2;
    baseBrassTrim.position.y = 0.072;
    pedGroup.add(baseBrassTrim);

    // 4 Adjustable Machined Brass Leveling Feet
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const fx = Math.cos(a) * 0.38;
      const fz = Math.sin(a) * 0.38;
      const foot = new THREE.Group();
      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(0.024, 0.028, 0.018, 24),
        this.materials.get('champagne-brass')
      );
      pad.position.y = 0.009;
      const thread = new THREE.Mesh(
        new THREE.CylinderGeometry(0.011, 0.011, 0.026, 16),
        this.materials.get('hardened-steel')
      );
      thread.position.y = 0.024;
      foot.add(pad, thread);
      foot.position.set(fx, 0, fz);
      pedGroup.add(foot);
    }

    // Twin architectural darkened-steel / anodized vertical cradle columns flanking the open pendulum bay
    for (const side of [-1, 1]) {
      const col = new THREE.Mesh(
        new THREE.BoxGeometry(0.058, 0.84, 0.14),
        this.materials.get('anodized-black')
      );
      col.position.set(side * 0.255, 0.48, 0);
      col.castShadow = true;
      col.receiveShadow = true;
      pedGroup.add(col);

      const brassInlay = new THREE.Mesh(
        new THREE.BoxGeometry(0.008, 0.78, 0.146),
        this.materials.get('champagne-brass')
      );
      brassInlay.position.set(side * 0.226, 0.48, 0);
      pedGroup.add(brassInlay);

      // Curved cradle yoke supporting the 90 cm outer case ring
      const yoke = new THREE.Mesh(
        new THREE.CylinderGeometry(0.028, 0.036, 0.22, 24),
        this.materials.get('darkened-steel')
      );
      yoke.position.set(side * 0.31, 0.86, 0);
      yoke.rotation.z = side * 0.42;
      yoke.castShadow = true;
      pedGroup.add(yoke);
    }

    // Engraved Manufacturer Plaque on front pedestal crossbeam:
    // KRONOS / CORE LOOP STUDIO / ASTRONOMICAL INSTRUMENT No. 001
    const crossBeam = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.135, 0.055),
      this.materials.get('anodized-black')
    );
    crossBeam.position.set(0, 0.22, 0.075);
    crossBeam.castShadow = true;
    pedGroup.add(crossBeam);

    const plaqueMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.11, 0.006),
      this.materials.plaqueMat
    );
    plaqueMesh.position.set(0, 0.22, 0.105);
    pedGroup.add(plaqueMesh);

    // 4 tiny blued screws pinning the manufacturer plaque
    for (const sx of [-0.145, 0.145]) {
      for (const sy of [-0.042, 0.042]) {
        const sc = buildBluedScrew(0.004, this.materials, 'enclosure_pedestal');
        sc.position.set(sx, 0.22 + sy, 0.109);
        pedGroup.add(sc);
      }
    }

    this.instrumentCore.add(pedGroup);
    this.registerPart({
      id: 'enclosure_pedestal',
      code: '06.01',
      name: 'Architectural Pedestal & Plaque',
      assembly: 'enclosure',
      material: 'Satin-black anodized aluminum & engraved brass',
      object: pedGroup,
      homePos: pedGroup.position.clone(),
      explodeOffset: new THREE.Vector3(0, -0.22, 0),
      explodeStage: 9,
      connectedTo: 'Outer Structural Ring (06.02)',
      purpose: 'Supports the 90 cm astronomical instrument with open pendulum bay and leveling feet.',
      education: {
        discover: 'A monumental black anodized pedestal with adjustable brass leveling feet and the engraved serial plaque: KRONOS — CORE LOOP STUDIO — No. 001.',
        understand: 'The twin-column open gallery gives the temperature-compensated seconds pendulum unobstructed clearance to swing visibly beneath the movement.',
        investigate: 'Height: 0.85 m to cradle axis. Four M14 brass leveling feet allow precision vertical plumb alignment required for equal pendulum beat.'
      }
    });

    // 2. Main Darkened Steel Structural Drum & Beveled Champagne-Brass Outer Case
    const caseRingGroup = new THREE.Group();
    const outerDrum = new THREE.Mesh(
      new THREE.CylinderGeometry(R, R, 0.27, 96, 1, true),
      this.materials.get('darkened-steel')
    );
    outerDrum.rotation.x = Math.PI / 2;
    outerDrum.castShadow = true;
    outerDrum.receiveShadow = true;
    caseRingGroup.add(outerDrum);

    const innerWall = new THREE.Mesh(
      new THREE.CylinderGeometry(R - 0.022, R - 0.022, 0.27, 96, 1, true),
      this.materials.get('anodized-black')
    );
    innerWall.rotation.x = Math.PI / 2;
    caseRingGroup.add(innerWall);

    // Front & rear chamfered architectural flange rims
    for (const zSign of [-1, 1]) {
      const flange = new THREE.Mesh(
        new THREE.TorusGeometry(R - 0.011, 0.015, 24, 96),
        this.materials.get('champagne-brass')
      );
      flange.position.z = zSign * 0.135;
      flange.castShadow = true;
      caseRingGroup.add(flange);
    }

    // 8 machined brass perimeter structural tie-bolts around case rim
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const sc = buildBluedScrew(0.0075, this.materials, 'enclosure_case_ring');
      sc.position.set(Math.cos(a) * (R - 0.012), Math.sin(a) * (R - 0.012), 0.148);
      caseRingGroup.add(sc);
    }

    this.instrumentCore.add(caseRingGroup);
    this.registerPart({
      id: 'enclosure_case_ring',
      code: '06.02',
      name: 'Main Structural Drum (Ø 900 mm)',
      assembly: 'enclosure',
      material: 'Darkened steel & machined champagne brass',
      object: caseRingGroup,
      homePos: caseRingGroup.position.clone(),
      explodeOffset: new THREE.Vector3(0, 0, -0.05),
      explodeStage: 2,
      connectedTo: 'Pedestal (06.01), Front Bezel (06.03), Structural Plates',
      purpose: 'Primary 90 cm circular enclosure housing the movement, dial, and optical crystal.',
      education: {
        discover: 'The 90-centimeter machined steel and brass ring that frames KRONOS like a monumental observatory regulator.',
        understand: 'Isolates the precision gear train from thermal warping and dust while anchoring the planetary orrery plinth above.',
        investigate: 'Outer diameter: 900.0 mm, wall thickness: 22.0 mm, depth: 270.0 mm.'
      }
    });

    // 3. Outer Front Retaining Bezel Ring (Stage 2 of Explode)
    const frontBezel = new THREE.Group();
    const bezelMain = new THREE.Mesh(
      new THREE.TorusGeometry(R - 0.028, 0.022, 28, 96),
      this.materials.get('polished-brass')
    );
    bezelMain.position.z = 0.142;
    bezelMain.castShadow = true;
    const bezelStep = new THREE.Mesh(
      new THREE.TorusGeometry(R - 0.048, 0.008, 20, 96),
      this.materials.get('darkened-steel')
    );
    bezelStep.position.z = 0.152;
    frontBezel.add(bezelMain, bezelStep);
    this.instrumentCore.add(frontBezel);
    this.registerPart({
      id: 'enclosure_front_bezel',
      code: '06.03',
      name: 'Front Retaining Bezel Ring',
      assembly: 'enclosure',
      material: 'Polished brass & darkened steel',
      object: frontBezel,
      homePos: frontBezel.position.clone(),
      explodeOffset: new THREE.Vector3(0, 0, 0.52),
      explodeStage: 2,
      connectedTo: 'Front Sapphire Glass (06.04) & Main Drum (06.02)',
      purpose: 'Secures the low-reflection sapphire optical dome against the instrument housing.',
      education: {
        discover: 'A stepped polished-brass bezel framing the celestial dial and locking the front sapphire crystal.',
        understand: 'Separates in Stage 2 of the exploded view immediately after the optical glass lifts away.',
        investigate: 'Machined CNC chamfered profile, Ø 844 mm inner aperture.'
      }
    });

    // 4. Front Low-Reflection Optical Sapphire Glass Dome (Stage 1 of Explode)
    this.frontGlassGroup = new THREE.Group();
    const frontGlass = new THREE.Mesh(
      new THREE.SphereGeometry(R * 1.48, 64, 32, 0, Math.PI * 2, 0, 0.44),
      this.materials.get('optical-glass')
    );
    frontGlass.rotation.x = Math.PI / 2;
    frontGlass.position.z = -0.455; // apex lands smoothly at z = +0.185!
    this.frontGlassGroup.add(frontGlass);
    this.instrumentCore.add(this.frontGlassGroup);
    this.registerPart({
      id: 'enclosure_front_glass',
      code: '06.04',
      name: 'Front Sapphire Optical Crystal',
      assembly: 'enclosure',
      material: 'Anti-reflective synthetic sapphire glass',
      object: this.frontGlassGroup,
      homePos: this.frontGlassGroup.position.clone(),
      explodeOffset: new THREE.Vector3(0, 0, 0.78),
      explodeStage: 1,
      connectedTo: 'Front Retaining Bezel (06.03)',
      purpose: 'Protects the celestial dial and sculpted hands while subtly attenuating high-frequency ticking.',
      education: {
        discover: 'A gently domed optical sapphire crystal that shields the delicate blued-steel hands.',
        understand: 'In addition to protecting the enamel dial, closing the crystal physically dampens high-frequency acoustic overtones from the escapement.',
        investigate: 'Refractive index n = 1.76 (synthetic corundum), dual-sided museum anti-reflective coating.'
      }
    });

    // 5. Removable Rear Exhibition Sapphire Enclosure (Stage 1 of Explode)
    this.rearGlassGroup = new THREE.Group();
    const rearRing = new THREE.Mesh(
      new THREE.TorusGeometry(R - 0.028, 0.018, 24, 96),
      this.materials.get('champagne-brass')
    );
    rearRing.position.z = -0.165;
    const rearGlass = new THREE.Mesh(
      new THREE.CircleGeometry(R - 0.036, 64),
      this.materials.get('optical-glass')
    );
    rearGlass.rotation.y = Math.PI;
    rearGlass.position.z = -0.168;
    this.rearGlassGroup.add(rearRing, rearGlass);
    this.instrumentCore.add(this.rearGlassGroup);
    this.registerPart({
      id: 'enclosure_rear_glass',
      code: '06.05',
      name: 'Removable Rear Exhibition Enclosure',
      assembly: 'enclosure',
      material: 'Champagne brass & optical glass',
      object: this.rearGlassGroup,
      homePos: this.rearGlassGroup.position.clone(),
      explodeOffset: new THREE.Vector3(0, 0, -0.78),
      explodeStage: 1,
      connectedTo: 'Main Structural Drum (06.02)',
      purpose: 'Removable exhibition backplate revealing the entire skeletonized mechanical movement.',
      education: {
        discover: 'A clear rear exhibition cover that allows museum visitors to inspect the running gear train from behind.',
        understand: 'Lifts away first during disassembly to expose the pendulum, anchor escapement, and mainspring barrel.',
        investigate: 'Removable bayonet bezel ring with optical glass pane (Ø 828 mm).'
      }
    });

    // 6. Physical Knurled Brass Winding Crown at 3 o'clock (x = +0.475)
    this.windingCrownGroup = new THREE.Group();
    this.windingCrownGroup.position.set(R + 0.028, 0, -0.062);

    const crownStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 0.085, 20),
      this.materials.get('hardened-steel')
    );
    crownStem.rotation.z = Math.PI / 2;
    crownStem.position.x = -0.03;

    const crownKnob = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.036, 0.032, 36),
      this.materials.get('polished-brass')
    );
    crownKnob.rotation.z = Math.PI / 2;
    crownKnob.castShadow = true;

    // Machined knurling flutes around the winding crown
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const flute = new THREE.Mesh(
        new THREE.BoxGeometry(0.030, 0.004, 0.004),
        this.materials.get('champagne-brass')
      );
      flute.position.set(0, Math.cos(a) * 0.0365, Math.sin(a) * 0.0365);
      this.windingCrownGroup.add(flute);
    }

    this.windingCrownGroup.add(crownStem, crownKnob);
    this.instrumentCore.add(this.windingCrownGroup);
    this.registerPart({
      id: 'enclosure_winding_crown',
      code: '06.08',
      name: 'Physical Winding Crown',
      assembly: 'enclosure',
      material: 'Fluted polished brass & hardened steel',
      object: this.windingCrownGroup,
      homePos: this.windingCrownGroup.position.clone(),
      explodeOffset: new THREE.Vector3(0.26, 0, -0.08),
      explodeStage: 2,
      connectedTo: 'Crown Winding Wheel (04.06) & Mainspring Barrel (04.02)',
      purpose: 'Manual tactile winding & time-setting crown coupled to the barrel ratchet train.',
      education: {
        discover: 'The fluted brass crown on the right rim used to wind KRONOS’s 80-hour mainspring.',
        understand: 'Rotating the crown drives the 24-tooth Crown Wheel into the 48-tooth Ratchet Wheel, replenishing spring torque.',
        investigate: '24 precision perimeter flutes, Ø 72 mm knob, coupled via hardened steel winding stem.'
      },
      isPowerPath: true
    });
  }

  // ===========================================================================
  // ASSEMBLY C — MECHANICAL MOVEMENT (PLATES, BRIDGES, GEARS, ESCAPEMENT, PENDULUM)
  // ===========================================================================
  private buildAssemblyC_MechanicalMovement(): void {
    // 1. Three Skeletonized Brushed-Rhodium Structural Plates (Front, Mid, Rear)
    const createSkeletonPlate = (zPos: number, radius: number, thickness: number, cutoutCount: number): THREE.Mesh => {
      const shape = new THREE.Shape();
      shape.absarc(0, 0, radius, 0, Math.PI * 2, false);

      // Center arbor aperture
      const centerHole = new THREE.Path();
      centerHole.absarc(0, 0, 0.036, 0, Math.PI * 2, true);
      shape.holes.push(centerHole);

      // Architectural skeletonized viewing apertures exposing the internal brass gear trains
      for (let i = 0; i < cutoutCount; i++) {
        const a0 = (i / cutoutCount) * Math.PI * 2 + 0.13;
        const a1 = ((i + 1) / cutoutCount) * Math.PI * 2 - 0.13;
        const rIn = 0.095;
        const rOut = radius - 0.048;
        const hole = new THREE.Path();
        hole.moveTo(Math.cos(a0) * rIn, Math.sin(a0) * rIn);
        for (let s = 0; s <= 12; s++) {
          const a = a0 + (a1 - a0) * (s / 12);
          hole.lineTo(Math.cos(a) * rOut, Math.sin(a) * rOut);
        }
        for (let s = 12; s >= 0; s--) {
          const a = a0 + (a1 - a0) * (s / 12);
          hole.lineTo(Math.cos(a) * rIn, Math.sin(a) * rIn);
        }
        hole.closePath();
        shape.holes.push(hole);
      }

      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: thickness,
        bevelEnabled: true,
        bevelThickness: 0.0012,
        bevelSize: 0.0012,
        bevelSegments: 2,
        curveSegments: 48
      });
      geo.center();
      const mesh = new THREE.Mesh(geo, this.materials.get('brushed-rhodium'));
      mesh.position.z = zPos;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      return mesh;
    };

    const frontPlate = createSkeletonPlate(0.056, 0.375, 0.008, 6);
    this.instrumentCore.add(frontPlate);
    this.registerPart({
      id: 'plate_front',
      code: '04.50',
      name: 'Front Skeletonized Mainplate',
      assembly: 'movement',
      material: 'Brushed rhodium-plated nickel silver (Côtes de Genève)',
      object: frontPlate,
      homePos: frontPlate.position.clone(),
      explodeOffset: new THREE.Vector3(0, 0, 0.24),
      explodeStage: 5,
      connectedTo: 'Motion Work, Lunar Train, Calendar Mechanism, Case Pillars',
      purpose: 'Supports front pivots of the motion work, perpetual calendar, and lunar gear train.',
      education: {
        discover: 'A pierced nickel-silver structural plate finished with traditional Geneva stripes.',
        understand: 'Large architectural cutouts reduce mass while allowing unobstructed sightlines into the running gears.',
        investigate: 'Diameter 750 mm, thickness 8.0 mm. Machined with chamfered anglage along every window.'
      }
    });

    const midPlate = createSkeletonPlate(-0.012, 0.375, 0.008, 6);
    this.instrumentCore.add(midPlate);
    this.registerPart({
      id: 'plate_mid',
      code: '04.51',
      name: 'Central Division Mainplate',
      assembly: 'movement',
      material: 'Brushed rhodium-plated nickel silver',
      object: midPlate,
      homePos: midPlate.position.clone(),
      explodeOffset: new THREE.Vector3(0, 0, -0.02),
      explodeStage: 5,
      connectedTo: 'Going Train & Astronomical Complications',
      purpose: 'Separates the high-torque going train at the rear from the front astronomical complications.',
      education: {
        discover: 'The central structural spine dividing the power-delivery clockwork from the calendar and dial trains.',
        understand: 'Carries ruby pivot bearings for the Center Arbor, Third Arbor, and Decade Carrier.',
        investigate: 'Diameter 750 mm, thickness 8.0 mm. Anchored by six turned brass movement pillars.'
      }
    });

    const rearPlate = createSkeletonPlate(-0.104, 0.375, 0.009, 6);
    this.instrumentCore.add(rearPlate);
    this.registerPart({
      id: 'plate_rear',
      code: '04.52',
      name: 'Rear Exhibition Mainplate',
      assembly: 'movement',
      material: 'Brushed rhodium-plated nickel silver',
      object: rearPlate,
      homePos: rearPlate.position.clone(),
      explodeOffset: new THREE.Vector3(0, 0, -0.44),
      explodeStage: 5,
      connectedTo: 'Going Train, Barrel Bridge, Escapement Bridge',
      purpose: 'Rear primary structural frame holding the going train jewel bearings and engraved bridges.',
      education: {
        discover: 'The open rear skeleton plate framed behind the sapphire exhibition back.',
        understand: 'Holds the rear pivots of the mainspring barrel, center wheel, third wheel, and escape arbor.',
        investigate: 'Diameter 750 mm, thickness 9.0 mm. Six peripheral tie-pillars maintain ±0.02 mm parallelism.'
      }
    });

    // 6 Turned Brass Structural Pillars & 12 Heat-Blued Screws tying the 3 mainplates together
    const pillarsGroup = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const px = Math.cos(a) * 0.345;
      const py = Math.sin(a) * 0.345;
      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.010, 0.010, 0.168, 20),
        this.materials.get('champagne-brass')
      );
      pillar.rotation.x = Math.PI / 2;
      pillar.position.set(px, py, -0.024);
      pillar.castShadow = true;
      pillarsGroup.add(pillar);

      const frontScrew = buildBluedScrew(0.0085, this.materials, 'movement_pillars');
      frontScrew.position.set(px, py, 0.062);
      const rearScrew = buildBluedScrew(0.0085, this.materials, 'movement_pillars');
      rearScrew.position.set(px, py, -0.111);
      rearScrew.rotation.y = Math.PI;
      pillarsGroup.add(frontScrew, rearScrew);
    }
    this.instrumentCore.add(pillarsGroup);
    this.registerPart({
      id: 'movement_pillars',
      code: '04.53',
      name: 'Six Structural Pillars & Blued Fasteners',
      assembly: 'movement',
      material: 'Turned champagne brass & heat-blued steel',
      object: pillarsGroup,
      homePos: pillarsGroup.position.clone(),
      explodeOffset: new THREE.Vector3(0, 0, -0.22),
      explodeStage: 5,
      connectedTo: 'Front, Central & Rear Mainplates (04.50–04.52)',
      purpose: 'Maintains exact axial spacing and parallelism across all three structural movement plates.',
      education: {
        discover: 'Six machined brass columns fastened with heat-blued slotted steel screws.',
        understand: 'Heat-bluing steel at ~290°C creates a protective oxide finish while signaling hand-finished horological fasteners.',
        investigate: 'Pitch circle Ø 690 mm, length 168.0 mm, twelve M8 slotted screws.'
      }
    });

    // Architectural Rear Escapement Cock Bridge & Barrel Bridge (Stage 6 of Explode)
    const escNode = this.gearTrain.getNode('escape_wheel')!;
    const escBridge = new THREE.Group();
    escBridge.position.set(escNode.center[0], escNode.center[1] + 0.032, -0.116);
    const bridgeBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.155, 0.032, 0.008),
      this.materials.get('brushed-rhodium')
    );
    bridgeBar.castShadow = true;
    escBridge.add(bridgeBar);
    const escJewel = buildRubyJewelBearing(0.0075, this.materials, 'bridge_escapement');
    escJewel.position.set(0, -0.032, -0.004);
    escBridge.add(escJewel);
    for (const sx of [-0.062, 0.062]) {
      const sc = buildBluedScrew(0.006, this.materials, 'bridge_escapement');
      sc.position.set(sx, 0, -0.005);
      sc.rotation.y = Math.PI;
      escBridge.add(sc);
    }
    this.instrumentCore.add(escBridge);
    this.registerPart({
      id: 'bridge_escapement',
      code: '04.54',
      name: 'Escapement Cock Bridge & Ruby Chaton',
      assembly: 'escapement',
      material: 'Brushed rhodium, brass chaton, synthetic ruby & blued screws',
      object: escBridge,
      homePos: escBridge.position.clone(),
      explodeOffset: new THREE.Vector3(0.04, 0.16, -0.56),
      explodeStage: 6,
      connectedTo: 'Escape Wheel (04.17) & Anchor Escapement (04.18a)',
      purpose: 'Suspends the rear jeweled pivots of the escape wheel and deadbeat anchor.',
      education: {
        discover: 'A cantilevered horological bridge holding a crimson synthetic ruby jewel at the heart of the escapement.',
        understand: 'Synthetic ruby (corundum, Mohs 9) reduces pivot friction dramatically where the escape wheel pulses 86,400 times every day.',
        investigate: 'Beveled rhodium bridge, gold chaton jewel bearing, dual heat-blued retaining screws.'
      }
    });

    const barrelNode = this.gearTrain.getNode('great_wheel')!;
    const barrelBridge = new THREE.Group();
    barrelBridge.position.set(barrelNode.center[0], barrelNode.center[1], -0.116);
    const bBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.23, 0.048, 0.009),
      this.materials.get('brushed-rhodium')
    );
    bBar.rotation.z = 0.55;
    bBar.castShadow = true;
    barrelBridge.add(bBar);
    const barrelJewel = buildRubyJewelBearing(0.011, this.materials, 'bridge_barrel');
    barrelJewel.position.z = -0.005;
    barrelBridge.add(barrelJewel);
    for (const d of [-0.095, 0.095]) {
      const sc = buildBluedScrew(0.0065, this.materials, 'bridge_barrel');
      sc.position.set(Math.cos(0.55) * d, Math.sin(0.55) * d, -0.005);
      sc.rotation.y = Math.PI;
      barrelBridge.add(sc);
    }
    this.instrumentCore.add(barrelBridge);
    this.registerPart({
      id: 'bridge_barrel',
      code: '04.55',
      name: 'Mainspring Barrel Bridge',
      assembly: 'movement',
      material: 'Brushed rhodium, ruby bearing & blued screws',
      object: barrelBridge,
      homePos: barrelBridge.position.clone(),
      explodeOffset: new THREE.Vector3(-0.15, -0.12, -0.56),
      explodeStage: 6,
      connectedTo: 'Mainspring Barrel (04.02) & Winding Ratchet (04.03)',
      purpose: 'Anchors the high-torque mainspring barrel arbor and winding click assembly.',
      education: {
        discover: 'The heavy structural bridge absorbing the full torque of the wound mainspring.',
        understand: 'Locks the barrel arbor in place and supports the spring-loaded retaining click.',
        investigate: 'Span 230 mm, 9 mm rhodium plate section, ruby jewel pivot.'
      }
    });

    // Winding Click & Retaining Spring engaging Ratchet Wheel (04.03)
    const ratchetNode = this.gearTrain.getNode('ratchet_wheel')!;
    this.clickPivot = new THREE.Group();
    this.clickPivot.position.set(
      ratchetNode.center[0] + ratchetNode.pitchRadius * 0.92,
      ratchetNode.center[1] + ratchetNode.pitchRadius * 0.65,
      ratchetNode.center[2]
    );
    const clickPawl = new THREE.Mesh(
      new THREE.BoxGeometry(0.036, 0.010, 0.006),
      this.materials.get('hardened-steel')
    );
    clickPawl.position.x = -0.015;
    clickPawl.rotation.z = -0.45;
    const clickScrew = buildBluedScrew(0.0055, this.materials, 'winding_click');
    clickScrew.position.z = -0.004;
    clickScrew.rotation.y = Math.PI;
    const clickSpring = new THREE.Mesh(
      new THREE.TorusGeometry(0.018, 0.0014, 8, 24, Math.PI * 1.15),
      this.materials.get('blued-steel')
    );
    clickSpring.position.set(0.008, 0.008, 0);
    this.clickPivot.add(clickPawl, clickScrew, clickSpring);
    this.instrumentCore.add(this.clickPivot);
    this.registerPart({
      id: 'winding_click',
      code: '04.04',
      name: 'Retaining Click & Click Spring',
      assembly: 'movement',
      material: 'Hardened steel & blued spring steel',
      object: this.clickPivot,
      homePos: this.clickPivot.position.clone(),
      explodeOffset: new THREE.Vector3(-0.08, -0.08, -0.40),
      explodeStage: 8,
      connectedTo: 'Winding Ratchet Wheel (04.03)',
      purpose: 'One-way pawl preventing the wound mainspring from unwinding backward.',
      education: {
        discover: 'The tiny steel latch that clicks audibly with every tooth as you wind the mainspring.',
        understand: 'Because this pawl permits motion in only one direction, reversing time in Time Machine Mode is explicitly flagged as an explanatory visualization.',
        investigate: 'Hardened steel beak with blued-steel curved leaf spring.'
      },
      isPowerPath: true
    });

    // Deadbeat Anchor Escapement (pivoted cleanly above Escape Wheel 04.17)
    this.anchorGroup = buildAnchorEscapement(escNode.pitchRadius, this.materials, 'anchor_escapement');
    this.anchorGroup.position.set(
      escNode.center[0],
      escNode.center[1] + escNode.pitchRadius * 1.48,
      escNode.center[2]
    );
    this.instrumentCore.add(this.anchorGroup);
    this.registerPart({
      id: 'anchor_escapement',
      code: '04.18a',
      name: 'Deadbeat Anchor Escapement',
      assembly: 'escapement',
      material: 'Hardened steel & synthetic ruby pallets',
      object: this.anchorGroup,
      homePos: this.anchorGroup.position.clone(),
      explodeOffset: new THREE.Vector3(0.04, 0.24, -0.36),
      explodeStage: 8,
      connectedTo: 'Escape Wheel (04.17) & Compensated Pendulum (04.29)',
      purpose: 'Locks and releases escape wheel teeth in 1-second increments while delivering sustaining impulses to the pendulum.',
      education: {
        discover: 'Rocking back and forth once every second, this steel anchor with crimson ruby tips catches and releases each tooth of the escape wheel.',
        understand: 'In a Graham deadbeat escapement, each tooth locks dead-still on the circular pallet face with zero recoil, then glides down the inclined impulse plane to sustain the pendulum.',
        investigate: 'Span: 7.5 teeth of the 30-tooth escape wheel. Operating arc: ±4.3° pendulum / ±8.3° anchor. Synthetic corundum impulse faces.'
      },
      isPowerPath: true
    });

    // Compensated Gridiron Seconds Pendulum (suspended behind rear plate, descending into open pedestal bay)
    const pendBuild = buildGridironPendulum(this.materials, 'gridiron_pendulum');
    this.pendulumGroup = pendBuild.group;
    this.pendulumBobGroup = pendBuild.bobGroup;
    this.pendulumGroup.position.set(0, 0.26, -0.145);
    this.instrumentCore.add(this.pendulumGroup);
    this.registerPart({
      id: 'gridiron_pendulum',
      code: '04.29',
      name: 'Compensated Gridiron Pendulum',
      assembly: 'escapement',
      material: 'Alternating steel & polished brass rods, brass bob',
      object: this.pendulumGroup,
      homePos: this.pendulumGroup.position.clone(),
      explodeOffset: new THREE.Vector3(0, -0.10, -0.62),
      explodeStage: 8,
      connectedTo: 'Deadbeat Anchor Escapement (04.18a)',
      purpose: 'Primary harmonic timebase beating once per second (T = 2.000 s) with thermal length compensation.',
      education: {
        discover: 'The rhythmic heart of KRONOS. Its alternating steel and brass bars expand at different rates to cancel temperature changes.',
        understand: 'Invented by John Harrison in the 1720s, the gridiron pendulum keeps its effective center of oscillation constant as room temperature varies. Adjust its rating nut in Watchmaker Mode to speed up or slow down time.',
        investigate: 'Period T = 2π√(L/g) = 2.000 s at effective L₀ = 0.9936 m. Changing L by ±1 mm alters daily rate by ∓43.5 seconds/day.'
      },
      isPowerPath: true
    });

    // Build all 46+ individual GearTrain gears + pivot ruby bearings!
    this.populateGearTrainMeshes();
  }

  private populateGearTrainMeshes(): void {
    const powerPathIds = new Set([
      'great_wheel',
      'ratchet_wheel',
      'crown_wheel',
      'center_pinion',
      'center_wheel',
      'third_pinion',
      'third_wheel',
      'escape_pinion',
      'escape_wheel',
      'fourth_wheel',
      'seconds_idler',
      'central_seconds_wheel',
      'cannon_pinion',
      'minute_wheel',
      'minute_pinion',
      'hour_wheel',
      'solar_24_wheel',
      'decade_carrier_wheel',
      'orrery_bevel_input'
    ]);

    const nodes = this.gearTrain.getAllNodes();
    for (const node of nodes) {
      const gearGroup = buildGearMeshGroup(node, this.materials);
      const isOrreryGear = node.axis === 'y';
      const parentContainer = isOrreryGear ? this.orreryGroup : this.instrumentCore;

      gearGroup.position.set(node.center[0], node.center[1], node.center[2]);

      // Add a visible ruby jewel pivot on rear/front major arbors
      if (node.axis === 'z' && (node.spokes > 0 || node.isEscapeWheel)) {
        const jewel = buildRubyJewelBearing(
          Math.max(0.004, Math.min(0.009, node.pitchRadius * 0.14)),
          this.materials,
          node.id
        );
        jewel.position.z = -node.thickness * 0.85;
        gearGroup.add(jewel);
      }

      parentContainer.add(gearGroup);
      this.gearVisuals.set(node.id, gearGroup);

      const parentNode = node.parentId ? this.gearTrain.getNode(node.parentId) : undefined;
      const childrenNames = nodes
        .filter((n) => n.parentId === node.id)
        .map((n) => `${n.code} ${n.name}`);
      const connParts: string[] = [];
      if (parentNode) connParts.push(`${parentNode.code} ${parentNode.name}`);
      connParts.push(...childrenNames);

      this.registerPart({
        id: node.id,
        code: node.code,
        name: node.name,
        assembly: node.assembly,
        material: this.humanMaterialName(node.material),
        object: gearGroup,
        homePos: gearGroup.position.clone(),
        explodeOffset: new THREE.Vector3(...node.explodeOffset),
        explodeStage: node.explodeStage,
        teeth: node.effectiveTeeth,
        moduleMm: +(node.module * 1000).toFixed(2),
        pitchDiameterMm: +(node.pitchDiameter * 1000).toFixed(2),
        rpm: node.rpm,
        connectedTo: connParts.length > 0 ? connParts.join(', ') : 'Central Arbor',
        purpose: node.purpose,
        education: node.education,
        isPowerPath: powerPathIds.has(node.id)
      });
    }
  }

  // ===========================================================================
  // ASSEMBLY A — THE CELESTIAL DIAL & SCULPTED HANDS
  // ===========================================================================
  private buildAssemblyA_CelestialDial(): void {
    const dialRadius = 0.398;

    // 1. Main Grand Feu Enamel Celestial Dial Plate (Stage 3 of Explode)
    const dialPlateGroup = new THREE.Group();
    dialPlateGroup.position.set(0, 0, 0.088);

    // Cut circular aperture at 6 o'clock for the 3D Moon sphere!
    const dialShape = new THREE.Shape();
    dialShape.absarc(0, 0, dialRadius, 0, Math.PI * 2, false);
    const moonHole = new THREE.Path();
    moonHole.absarc(0, -dialRadius * 0.34, dialRadius * 0.145, 0, Math.PI * 2, true);
    dialShape.holes.push(moonHole);

    const dialGeo = new THREE.ShapeGeometry(dialShape, 96);
    // Planar UV mapping matching our 2048x2048 canvas texture (R = 0.485 of canvas)
    const posAttr = dialGeo.attributes.position;
    const uvArr = new Float32Array(posAttr.count * 2);
    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const y = posAttr.getY(i);
      uvArr[i * 2] = 0.5 + (x / (dialRadius / 0.485));
      uvArr[i * 2 + 1] = 0.5 + (y / (dialRadius / 0.485));
    }
    dialGeo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));

    const dialMesh = new THREE.Mesh(dialGeo, this.materials.mainDialMat);
    dialMesh.receiveShadow = true;
    dialPlateGroup.add(dialMesh);

    // Brass backing rim & chamfered chapter bezel ring
    const dialBack = new THREE.Mesh(
      new THREE.RingGeometry(dialRadius * 0.96, dialRadius * 1.01, 96),
      this.materials.get('champagne-brass')
    );
    dialBack.position.z = 0.002;
    dialPlateGroup.add(dialBack);

    // Dynamic Daylight / Night Horizon Ring showing live sunrise-to-sunset arc
    const horizonGeo = new THREE.RingGeometry(dialRadius * 0.625, dialRadius * 0.665, 64, 1, 0, Math.PI);
    const horizonMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#D4B16A'),
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide
    });
    this.daylightMaskMesh = new THREE.Mesh(horizonGeo, horizonMat);
    this.daylightMaskMesh.position.z = 0.0025;
    dialPlateGroup.add(this.daylightMaskMesh);

    this.instrumentCore.add(dialPlateGroup);
    this.registerPart({
      id: 'celestial_dial_plate',
      code: '01.01',
      name: 'Grand Feu Enamel Celestial Dial',
      assembly: 'dial',
      material: 'Warm ivory & midnight-blue grand feu enamel',
      object: dialPlateGroup,
      homePos: dialPlateGroup.position.clone(),
      explodeOffset: new THREE.Vector3(0, 0, 0.36),
      explodeStage: 3,
      connectedTo: 'Front Mainplate (04.50) & Concentric Hands',
      purpose: 'Concentric horological & astronomical scales displaying local time, 24h cycle, Equation of Time, weekday, perpetual calendar, and lunar age.',
      education: {
        discover: 'The warm ivory and midnight-blue face of KRONOS, engraved with Roman numerals, a 24-hour scale, Equation of Time, weekday, perpetual calendar, and lunar age.',
        understand: 'Each concentric ring aligns with an independent coaxial drive sleeve passing through the central cannon pinion.',
        investigate: 'Diameter 796 mm. High-contrast charcoal engraving on ivory enamel ensures readability from across a gallery while rewarding macro inspection.'
      }
    });

    // 2. Rotating Zodiac & Ecliptic Ring
    const zodiacGeo = new THREE.RingGeometry(dialRadius * 0.49, dialRadius * 0.62, 96);
    this.zodiacRingMesh = new THREE.Mesh(zodiacGeo, this.materials.zodiacRingMat);
    this.zodiacRingMesh.position.set(0, 0, 0.092);
    this.instrumentCore.add(this.zodiacRingMesh);
    this.registerPart({
      id: 'zodiac_ecliptic_ring',
      code: '01.02',
      name: 'Rotating Zodiac & Ecliptic Ring',
      assembly: 'dial',
      material: 'Midnight-blue enamel & engraved gold leaf',
      object: this.zodiacRingMesh,
      homePos: this.zodiacRingMesh.position.clone(),
      explodeOffset: new THREE.Vector3(0, 0, 0.42),
      explodeStage: 3,
      connectedTo: 'Sidereal Output Wheel (04.33)',
      purpose: 'Rotates at the sidereal rate (23h 56m 4s) displaying the 12 zodiac constellations along the ecliptic.',
      education: {
        discover: 'An engraved midnight-blue celestial ring rotating with the starry sky behind the Sun pointer.',
        understand: 'Driven by the 59:57 × 31:32 sidereal gear train, it completes one rotation every sidereal day—nearly four minutes faster than the solar day.',
        investigate: '360° ecliptic scale graduated in 5° increments across 12 signs of 30° each.'
      }
    });

    // 3. Concentric Main Hands Stack (z = 0.097 .. 0.118)
    const addHand = (
      id: string,
      code: string,
      name: string,
      kind: 'hour' | 'minute' | 'second' | 'solar24' | 'utc' | 'sidereal',
      len: number,
      z: number,
      connectedTo: string,
      purpose: string,
      education: EducationContent
    ): THREE.Group => {
      const h = buildClockHand(kind, len, this.materials, id);
      h.position.set(0, 0, z);
      this.instrumentCore.add(h);
      this.registerPart({
        id,
        code,
        name,
        assembly: 'dial',
        material: kind === 'solar24' || kind === 'sidereal' ? 'Polished champagne brass' : 'Heat-blued steel',
        object: h,
        homePos: h.position.clone(),
        explodeOffset: new THREE.Vector3(0, 0, 0.46 + (z - 0.095) * 4.5),
        explodeStage: 3,
        connectedTo,
        purpose,
        education
      });
      return h;
    };

    this.siderealHand = addHand(
      'hand_sidereal',
      '01.03',
      'Sidereal Time Pointer',
      'sidereal',
      0.242,
      0.096,
      'Sidereal Output Wheel (04.33)',
      'Indicates Local Mean Sidereal Time (LMST) against the 24-hour celestial meridian.',
      {
        discover: 'Tracks star time—the exact hour angle of the Vernal Equinox for astronomical observers.',
        understand: 'Advances 3 minutes 55.9 seconds ahead of civil solar time every day, completing 366.24 sidereal days per year.',
        investigate: 'Mechanically driven at 1.0027412 rev/solar day via (59/57)×(31/32).'
      }
    );

    this.utcHand = addHand(
      'hand_utc',
      '01.04',
      'UTC 24-Hour Hand',
      'utc',
      0.272,
      0.100,
      '24-Hour Solar Wheel (04.23)',
      'Displays Coordinated Universal Time (UTC) on the concentric 24-hour scale.',
      {
        discover: 'Shows reference world time (UTC / Greenwich) on the inner 24-hour dial.',
        understand: 'Offset from the local 24-hour hand by your active time zone, turning once per mean solar day.',
        investigate: 'Coupled 1:1 to 24-Hour Solar Wheel (04.23) with clutch-settable timezone offset.'
      }
    );

    this.solar24Hand = addHand(
      'hand_solar_24h',
      '01.05',
      '24-Hour Solar Hand',
      'solar24',
      0.285,
      0.104,
      '24-Hour Solar Wheel (04.23)',
      'Tracks local solar day/night progression with golden Sun disk emblem.',
      {
        discover: 'Sweeps once every 24 hours—rising at dawn, culminating at noon at the top, and descending into night below.',
        understand: 'Crosses the highlighted daylight horizon arc at your location’s computed sunrise and sunset times.',
        investigate: 'ω = −1/1440 RPM (1.000000 rev/86,400 s) driven by 04.23.'
      }
    );

    this.hourHand = addHand(
      'hand_hour',
      '01.06',
      'Breguet Hour Hand',
      'hour',
      0.255,
      0.109,
      'Hour Wheel (04.22)',
      'Sculpted blued-steel hour hand completing one revolution every 12 hours.',
      {
        discover: 'The classic open-tipped Breguet hour hand pointing to the Roman chapter numerals.',
        understand: 'Driven through the 12:1 coaxial motion work (45/15 × 48/12) so it remains centered on the minute shaft.',
        investigate: 'ω = −1/720 RPM (1 rev/43,200 s). Hand-blued carbon steel.'
      }
    );

    this.minuteHand = addHand(
      'hand_minute',
      '01.07',
      'Breguet Minute Hand',
      'minute',
      0.345,
      0.114,
      'Center Wheel (04.08)',
      'Long sculpted blued-steel minute hand completing one revolution per hour.',
      {
        discover: 'Sweeps the outer railroad minute track once every 60 minutes.',
        understand: 'Mounted directly on the Center Arbor (04.08), making it the primary direct readout of the going train.',
        investigate: 'ω = −1/60 RPM (1 rev/3,600 s). Precision counterpoised profile.'
      }
    );

    this.secondHand = addHand(
      'hand_second',
      '01.08',
      'Central Sweep Seconds Hand',
      'second',
      0.365,
      0.120,
      'Central Seconds Wheel (04.18)',
      'Counterweighted sweep seconds hand advancing in crisp 1-second escapement impulses.',
      {
        discover: 'Advances 6 degrees every second in exact lockstep with the deadbeat anchor escapement.',
        understand: 'At 1× speed you can see each crisp deadbeat step; in Time Machine mode it glides smoothly.',
        investigate: 'ω = −1.000000 RPM (60 beats/rev). Coupled via 48→32→48 seconds transfer train.'
      }
    );

    // Sub-dial hands (Equation of Time, Weekday, Power Reserve, Date, Month, Leap Cycle)
    this.eotHand = buildClockHand('subdial', 0.048, this.materials, 'subdial_eot');
    this.eotHand.position.set(0, dialRadius * 0.34, 0.095);
    this.instrumentCore.add(this.eotHand);
    this.registerPart({
      id: 'subdial_eot',
      code: '01.09',
      name: 'Equation of Time Indicator & Kidney Cam',
      assembly: 'dial',
      material: 'Heat-blued steel & brass kidney cam',
      object: this.eotHand,
      homePos: this.eotHand.position.clone(),
      explodeOffset: new THREE.Vector3(0, 0.06, 0.44),
      explodeStage: 3,
      connectedTo: 'Earth Annual Tube (03.21)',
      purpose: 'Displays the difference (−16.4 to +14.3 min) between true sundial solar time and uniform mean clock time.',
      education: {
        discover: 'Shows how many minutes ahead or behind a sundial is compared to an ordinary mechanical clock today.',
        understand: 'Caused by Earth’s elliptical orbit and 23.44° axial tilt, the Equation of Time swings between −16 minutes in February and +14 minutes in November.',
        investigate: 'Classical clocks trace a kidney-shaped annual cam; Precision Mode computes exact apparent solar right ascension vs mean longitude.'
      }
    });

    this.weekdayHand = buildClockHand('subdial', 0.044, this.materials, 'subdial_weekday');
    this.weekdayHand.position.set(-dialRadius * 0.34, 0, 0.095);
    this.instrumentCore.add(this.weekdayHand);

    this.powerReserveHand = buildClockHand('subdial', 0.030, this.materials, 'subdial_weekday');
    this.powerReserveHand.position.set(-dialRadius * 0.34, -0.018, 0.096);
    this.instrumentCore.add(this.powerReserveHand);
    this.registerPart({
      id: 'subdial_weekday',
      code: '01.10',
      name: 'Weekday & 80h Power Reserve Hands',
      assembly: 'dial',
      material: 'Heat-blued steel',
      object: this.weekdayHand,
      homePos: this.weekdayHand.position.clone(),
      explodeOffset: new THREE.Vector3(-0.06, 0, 0.44),
      explodeStage: 3,
      connectedTo: 'Weekday Wheel (05.13) & Mainspring Barrel (04.02)',
      purpose: 'Displays day of the week (SUN–SAT) and remaining hours of mainspring power reserve.',
      education: {
        discover: 'Points to the current day of the week while the lower reserve needle tracks remaining spring energy.',
        understand: 'Driven by the exact 7:1 reduction train (56/16 × 28/14 = 7.000 days).',
        investigate: '7-sector star scale; paired with 80-hour differential barrel indicator.'
      }
    });

    this.dateHand = buildClockHand('subdial', 0.052, this.materials, 'subdial_calendar');
    this.dateHand.position.set(dialRadius * 0.34, 0, 0.095);
    this.monthHand = buildClockHand('subdial', 0.036, this.materials, 'subdial_calendar');
    this.monthHand.position.set(dialRadius * 0.34, 0, 0.098);
    this.leapHand = buildClockHand('subdial', 0.022, this.materials, 'subdial_calendar');
    this.leapHand.position.set(dialRadius * 0.34, -0.022, 0.099);
    this.instrumentCore.add(this.dateHand, this.monthHand, this.leapHand);
    this.registerPart({
      id: 'subdial_calendar',
      code: '01.11',
      name: 'Perpetual Calendar Indicator Hands',
      assembly: 'calendar',
      material: 'Heat-blued steel & polished brass',
      object: this.dateHand,
      homePos: this.dateHand.position.clone(),
      explodeOffset: new THREE.Vector3(0.06, 0, 0.44),
      explodeStage: 3,
      connectedTo: '48-Month Program Cam (05.14) & Grand Lever (05.16)',
      purpose: 'Indicates day of month (1–31), month, and 4-year leap cycle.',
      education: {
        discover: 'Automatically knows 28-, 29-, 30-, and 31-day months without manual correction.',
        understand: 'Jumps cleanly across February 29 in leap years and skips February 29 in century exception years like 2100.',
        investigate: '31-step date star, 12-step month star, 48-month mechanical cam + 400-year Gregorian correction.'
      }
    });

    // Subtle Mechanical vs Astronomical Error Comparison Ghost Hands (visible in Mechanical / Error Demo)
    this.ghostSolarHand = new THREE.Group();
    const gLine = new THREE.Mesh(
      new THREE.BoxGeometry(0.0022, 0.275, 0.001),
      new THREE.MeshBasicMaterial({ color: '#B33A32', transparent: true, opacity: 0.72 })
    );
    gLine.position.y = 0.138;
    this.ghostSolarHand.add(gLine);
    this.ghostSolarHand.position.set(0, 0, 0.106);
    this.ghostSolarHand.visible = false;
    this.instrumentCore.add(this.ghostSolarHand);

    this.ghostLunarHand = new THREE.Group();
    const glLine = new THREE.Mesh(
      new THREE.BoxGeometry(0.002, 0.068, 0.001),
      new THREE.MeshBasicMaterial({ color: '#B33A32', transparent: true, opacity: 0.8 })
    );
    glLine.position.y = 0.034;
    this.ghostLunarHand.add(glLine);
    this.ghostLunarHand.position.set(0, -dialRadius * 0.34, 0.105);
    this.ghostLunarHand.visible = false;
    this.instrumentCore.add(this.ghostLunarHand);
  }

  // ===========================================================================
  // ASSEMBLY D — 3D SCULPTURAL LUNAR MECHANISM WITH LIVE TERMINATOR
  // ===========================================================================
  private buildAssemblyD_LunarMechanism(): void {
    const dialRadius = 0.398;
    const lunY = -dialRadius * 0.34;

    const lunarGroup = new THREE.Group();
    lunarGroup.position.set(0, lunY, 0.068);

    // Recessed midnight-blue dome cavity behind the 3D Moon
    const cavity = new THREE.Mesh(
      new THREE.SphereGeometry(0.062, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.55),
      this.materials.get('midnight-enamel')
    );
    cavity.rotation.x = -Math.PI / 2;
    cavity.position.z = 0.015;
    lunarGroup.add(cavity);

    // Sculpted 3D Miniature Moon with cratered procedural albedo + bump map
    // Uses a custom physical/standard material lit by a dedicated solar terminator directional light
    // OR a crisp shader-enhanced terminator so waxing/waning/quarters/full/new are unmistakable!
    const moonTex = createCelestialBodyTexture('moon');
    const moonMat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: moonTex.map },
        uSunDir: { value: new THREE.Vector3(0, 0, 1) }
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormalLocal;
        void main() {
          vUv = uv;
          vNormalLocal = normalize(normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D uMap;
        uniform vec3 uSunDir;
        varying vec2 vUv;
        varying vec3 vNormalLocal;
        void main() {
          vec3 albedo = texture2D(uMap, vUv).rgb;
          float ndotl = dot(normalize(vNormalLocal), normalize(uSunDir));
          // Realistic crisp lunar terminator with very subtle earthshine on the night hemisphere
          float lit = smoothstep(-0.04, 0.14, ndotl);
          float diffuse = max(0.0, ndotl);
          vec3 dayColor = albedo * (0.35 + 0.92 * diffuse);
          vec3 earthshine = albedo * vec3(0.045, 0.062, 0.095);
          vec3 color = mix(earthshine, dayColor, lit);
          gl_FragColor = vec4(color, 1.0);
        }
      `
    });

    this.moonSphereMesh = new THREE.Mesh(new THREE.SphereGeometry(0.043, 48, 36), moonMat);
    this.moonSphereMesh.castShadow = true;
    lunarGroup.add(this.moonSphereMesh);

    // Machined brass meridian cradle ring holding the 3D Moon
    const cradle = new THREE.Mesh(
      new THREE.TorusGeometry(0.056, 0.0038, 16, 48),
      this.materials.get('polished-brass')
    );
    cradle.position.z = 0.022;
    lunarGroup.add(cradle);

    this.moonTerminatorLight = new THREE.DirectionalLight('#FFF6E0', 0.0); // placeholder ref
    this.instrumentCore.add(lunarGroup);

    this.registerPart({
      id: 'lunar_3d_sphere',
      code: '05.05',
      name: '3D Lunar Phase Sphere',
      assembly: 'lunar',
      material: 'Sculpted cratered porcelain-silver sphere in brass bezel',
      object: lunarGroup,
      homePos: lunarGroup.position.clone(),
      explodeOffset: new THREE.Vector3(0, -0.14, 0.34),
      explodeStage: 3,
      connectedTo: 'Lunar Phase Wheel (05.04)',
      purpose: 'Displays waxing, waning, lunar terminator, and exact Earth–Moon–Sun phase illumination.',
      education: {
        discover: 'A three-dimensional miniature Moon whose shadow line—the terminator—glides across craters from New Moon through First Quarter, Full Moon, and Last Quarter.',
        understand: 'Driven by the 4-wheel compound lunar train behind the dial. Compare Mechanical vs Precision Mode to watch tiny gear-ratio errors accumulate over centuries.',
        investigate: 'Diameter 86.0 mm. Default train (98/15 × 113/25 = 29.530667 d) deviates by just 6.7 seconds per synodic month—1 day in 1,039 years.'
      }
    });
  }

  // ===========================================================================
  // ASSEMBLY E — VISIBLE PERPETUAL CALENDAR MECHANISM
  // ===========================================================================
  private buildAssemblyE_PerpetualCalendar(): void {
    const progNode = this.gearTrain.getNode('program_wheel_48m')!;

    // 1. Grand Lever (feels the 48-month program cam notch depth 0..3!)
    this.grandLeverGroup = new THREE.Group();
    this.grandLeverGroup.position.set(progNode.center[0] + 0.068, progNode.center[1] + 0.036, 0.038);

    const leverArm = new THREE.Mesh(
      new THREE.BoxGeometry(0.088, 0.009, 0.005),
      this.materials.get('hardened-steel')
    );
    leverArm.position.x = -0.038;
    const feelerPin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.003, 0.003, 0.012, 16),
      this.materials.get('synthetic-ruby')
    );
    feelerPin.rotation.x = Math.PI / 2;
    feelerPin.position.set(-0.078, -0.004, 0);
    const pivotScrew = buildBluedScrew(0.0055, this.materials, 'calendar_grand_lever');
    pivotScrew.position.z = 0.004;

    this.grandLeverGroup.add(leverArm, feelerPin, pivotScrew);
    this.instrumentCore.add(this.grandLeverGroup);
    this.registerPart({
      id: 'calendar_grand_lever',
      code: '05.16',
      name: 'Perpetual Calendar Grand Lever',
      assembly: 'calendar',
      material: 'Hardened steel, ruby feeler jewel & blued screw',
      object: this.grandLeverGroup,
      homePos: this.grandLeverGroup.position.clone(),
      explodeOffset: new THREE.Vector3(0.24, 0.02, 0.30),
      explodeStage: 5,
      connectedTo: '48-Month Program Cam (05.14) & Date Star Wheel',
      purpose: 'Senses the stepped notch depth of the 48-month cam to skip 1, 2, or 3 extra teeth on short months.',
      education: {
        discover: 'The mechanical “finger” that reads the notched calendar memory wheel every night at midnight.',
        understand: 'On February 28 of a common year, the Grand Lever drops to its deepest notch (depth 3), advancing the date wheel four steps directly to March 1.',
        investigate: 'Ruby feeler pin eliminates wear on the 48-month cam. Pivot angle encodes notch depths 0 (31d), 1 (30d), 2 (29d), and 3 (28d).'
      }
    });

    // 2. 400-Year Gregorian Century Correction Auxiliary Complication (explicitly documented!)
    const centuryGroup = new THREE.Group();
    centuryGroup.position.set(progNode.center[0] + 0.02, progNode.center[1] - 0.078, 0.038);

    this.centuryWheelMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.032, 0.0055, 40),
      this.materials.get('blued-steel')
    );
    this.centuryWheelMesh.rotation.x = Math.PI / 2;
    const centuryRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.032, 0.0022, 12, 40),
      this.materials.get('champagne-brass')
    );
    // 3 raised century-exception blocking pins at 100, 200, 300 yr marks (2100, 2200, 2300) and open notch at 0/400 (2000, 2400)!
    for (const deg of [90, 180, 270]) {
      const a = (deg * Math.PI) / 180;
      const pin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0028, 0.0028, 0.009, 12),
        this.materials.get('polished-brass')
      );
      pin.rotation.x = Math.PI / 2;
      pin.position.set(Math.cos(a) * 0.024, Math.sin(a) * 0.024, 0.004);
      this.centuryWheelMesh.add(pin);
    }
    centuryGroup.add(this.centuryWheelMesh, centuryRim);
    this.instrumentCore.add(centuryGroup);
    this.registerPart({
      id: 'calendar_century_wheel',
      code: '05.18',
      name: '400-Year Gregorian Century Complication',
      assembly: 'calendar',
      material: 'Blued steel cam & brass blocking pins (Auxiliary Simulated Complication)',
      object: centuryGroup,
      homePos: centuryGroup.position.clone(),
      explodeOffset: new THREE.Vector3(0.22, -0.14, 0.30),
      explodeStage: 5,
      connectedTo: '48-Month Program Cam (05.14) & Grand Lever (05.16)',
      purpose: 'Auxiliary simulated 400-year secular complication suppressing leap day in 2100, 2200, and 2300 while permitting 2000 and 2400.',
      education: {
        discover: 'A rare secular wheel that completes a single turn only once every 400 years.',
        understand: 'Ordinary 4-year perpetual calendars err in the year 2100 because Gregorian century years are not leap years unless divisible by 400. Its three brass pins block February 29 in 2100, 2200, and 2300.',
        investigate: 'Explicitly identified as a simulated auxiliary secular complication paired with the mechanically driven 48-month cam (05.14).'
      }
    });
  }

  // ===========================================================================
  // ASSEMBLY B — CROWNED PLANETARY ORRERY & ASTRONOMY MODE EXPANSION
  // ===========================================================================
  private buildAssemblyB_PlanetaryOrrery(): void {
    // 1. Machined Brass Orrery Plinth & Ecliptic Degree Ring crowning the top of the 90 cm drum
    const plinthGroup = new THREE.Group();
    plinthGroup.position.set(0, 0.452, 0);

    const baseCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.115, 0.145, 0.036, 48),
      this.materials.get('darkened-steel')
    );
    baseCollar.castShadow = true;
    const brassRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.125, 0.007, 16, 48),
      this.materials.get('polished-brass')
    );
    brassRing.rotation.x = Math.PI / 2;
    brassRing.position.y = 0.018;

    // 4 machined vertical bridge struts cradling the stacked planetary reduction gears
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const strut = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0045, 0.0045, 0.135, 16),
        this.materials.get('champagne-brass')
      );
      strut.position.set(Math.cos(a) * 0.095, 0.072, Math.sin(a) * 0.095);
      plinthGroup.add(strut);
    }

    // Upper openworked circular horizon ring surrounding the nested shafts
    const upperRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.098, 0.0045, 16, 64),
      this.materials.get('champagne-brass')
    );
    upperRing.rotation.x = Math.PI / 2;
    upperRing.position.y = 0.138;
    plinthGroup.add(baseCollar, brassRing, upperRing);

    this.orreryGroup.add(plinthGroup);
    this.registerPart({
      id: 'orrery_plinth',
      code: '02.00',
      name: 'Planetary Orrery Gearbox Plinth',
      assembly: 'orrery',
      material: 'Darkened steel & machined champagne brass',
      object: plinthGroup,
      homePos: plinthGroup.position.clone(),
      explodeOffset: new THREE.Vector3(0, 0.24, 0),
      explodeStage: 4,
      connectedTo: 'Main Drum (06.02) & Nested Planetary Gear Stack (03.05–03.41)',
      purpose: 'Houses the vertical concentric planetary reduction stack crowning the astronomical clock.',
      education: {
        discover: 'The brass gallery atop KRONOS that carries the entire mechanical solar system.',
        understand: 'Inside this open frame sit eight nested concentric tubes—each turning at its planet’s exact geared orbital velocity.',
        investigate: 'Eight coaxial sleeves driven by prime-factored compound trains (0.13–9.5 ppm accuracy).'
      }
    });

    // 2. Central Sun Sphere atop the nested concentric shaft column
    const sunY = 0.655;
    const sunGroup = new THREE.Group();
    sunGroup.position.set(0, sunY, 0);

    const sunTex = createCelestialBodyTexture('sun');
    const sunMat = new THREE.MeshStandardMaterial({
      map: sunTex.map,
      emissive: new THREE.Color('#F2A83B'),
      emissiveMap: sunTex.map,
      emissiveIntensity: 0.72,
      roughness: 0.35,
      metalness: 0.1
    });
    this.sunMesh = new THREE.Mesh(new THREE.SphereGeometry(0.036, 40, 32), sunMat);
    sunGroup.add(this.sunMesh);

    // Subtle warm local point light radiating from the Sun onto the inner planets
    this.sunPointLight = new THREE.PointLight('#FFE2A8', 1.6, 4.5, 1.5);
    sunGroup.add(this.sunPointLight);

    // Central brass pedestal stem supporting the Sun
    const sunStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0055, 0.0065, 0.195, 24),
      this.materials.get('polished-brass')
    );
    sunStem.position.y = -0.105;
    sunGroup.add(sunStem);

    this.orreryGroup.add(sunGroup);
    this.registerPart({
      id: 'orrery_sun',
      code: '02.01',
      name: 'The Sun (Central Solar Finial)',
      assembly: 'orrery',
      material: 'Gilded luminous brass solar globe',
      object: sunGroup,
      homePos: sunGroup.position.clone(),
      explodeOffset: new THREE.Vector3(0, 0.85, 0),
      explodeStage: 4,
      connectedTo: 'Central Orrery Column (02.00)',
      purpose: 'Focal center of the heliocentric planetary orrery.',
      education: {
        discover: 'The radiant centerpiece of the solar system around which all eight articulated planetary arms revolve.',
        understand: 'In Instrument View, planetary distances and diameters are deliberately compressed for physical legibility; switch to Astronomy Mode to expand the orbital architecture.',
        investigate: 'Scale disclosure: true Sun diameter is 109× Earth and Neptune orbits at 30.07 AU; KRONOS compresses radii logarithmically for museum legibility.'
      }
    });

    // 3. All 8 Articulated Planets + Earth's Moon + Saturn's Rings + Orbital Tracks
    const saturnRingTex = createSaturnRingTexture();

    PLANET_CATALOG.forEach((p, idx) => {
      const pivotGroup = new THREE.Group();
      // Nested concentric collar stepped neatly down from innermost (Mercury) to outermost (Neptune)
      const collarY = 0.605 - idx * 0.0045;
      const tubeRadius = 0.0085 + idx * 0.0024;
      pivotGroup.position.set(0, collarY, 0);

      // Concentric brass sleeve collar on the central column
      const sleeve = new THREE.Mesh(
        new THREE.CylinderGeometry(tubeRadius, tubeRadius, 0.0042, 28),
        this.materials.get('polished-brass')
      );
      pivotGroup.add(sleeve);

      // Machined brass radial arm + vertical planet support stem
      const armGroup = new THREE.Group();
      const armBar = new THREE.Mesh(
        new THREE.BoxGeometry(p.orreryRadiusM, 0.0032, 0.0045),
        this.materials.get('polished-brass')
      );
      armBar.position.set(p.orreryRadiusM / 2, 0, 0);
      armBar.castShadow = true;

      const stemHeight = sunY - collarY;
      const armStem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0018, 0.0024, stemHeight, 14),
        this.materials.get('polished-brass')
      );
      armStem.position.set(p.orreryRadiusM, stemHeight / 2, 0);
      armGroup.add(armBar, armStem);
      pivotGroup.add(armGroup);

      // Planet holder positioned at the tip of the radial arm (or expanded orbit in Astronomy Mode)
      const planetHolder = new THREE.Group();
      planetHolder.position.set(p.orreryRadiusM, stemHeight, 0);
      pivotGroup.add(planetHolder);

      // Realistic procedural textured planet sphere with true axial tilt
      const pTex = createCelestialBodyTexture(p.key);
      const pMat = new THREE.MeshStandardMaterial({
        map: pTex.map,
        bumpMap: pTex.bumpMap,
        bumpScale: 0.0008,
        roughness: p.key === 'earth' ? 0.45 : 0.62,
        metalness: 0.04
      });
      const planetMesh = new THREE.Mesh(
        new THREE.SphereGeometry(p.orrerySphereRadiusM, 32, 24),
        pMat
      );
      planetMesh.castShadow = true;
      planetMesh.receiveShadow = true;
      // Apply true axial obliquity
      const tiltGroup = new THREE.Group();
      tiltGroup.rotation.z = THREE.MathUtils.degToRad(p.axialTiltDeg);
      tiltGroup.add(planetMesh);
      planetHolder.add(tiltGroup);

      // Axial tilt indicator vector (visible in Astronomy Mode)
      const axisPts = [
        new THREE.Vector3(0, -p.orrerySphereRadiusM * 2.1, 0),
        new THREE.Vector3(0, p.orrerySphereRadiusM * 2.1, 0)
      ];
      const axisLine = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(axisPts),
        new THREE.LineBasicMaterial({ color: '#E0C68C', transparent: true, opacity: 0.65 })
      );
      axisLine.visible = false;
      tiltGroup.add(axisLine);

      // Saturn's iconic translucent ring system (with Cassini division!)
      if (p.key === 'saturn') {
        const ringGeo = new THREE.RingGeometry(
          p.orrerySphereRadiusM * 1.32,
          p.orrerySphereRadiusM * 2.38,
          64
        );
        // Remap radial UVs cleanly from inner radius to outer radius
        const pos = ringGeo.attributes.position;
        const uv = ringGeo.attributes.uv;
        const rIn = p.orrerySphereRadiusM * 1.32;
        const rOut = p.orrerySphereRadiusM * 2.38;
        for (let vi = 0; vi < pos.count; vi++) {
          const r = Math.hypot(pos.getX(vi), pos.getY(vi));
          uv.setXY(vi, (r - rIn) / (rOut - rIn), 0.5);
        }
        const ringMesh = new THREE.Mesh(
          ringGeo,
          new THREE.MeshStandardMaterial({
            map: saturnRingTex,
            transparent: true,
            side: THREE.DoubleSide,
            roughness: 0.55,
            depthWrite: false
          })
        );
        ringMesh.rotation.x = Math.PI / 2;
        tiltGroup.add(ringMesh);
      }

      // Earth's orbiting miniature Moon on an articulated epicycle brass arm!
      let moonPivot: THREE.Group | undefined;
      let moonMesh: THREE.Mesh | undefined;
      if (p.key === 'earth') {
        moonPivot = new THREE.Group();
        const mArm = new THREE.Mesh(
          new THREE.BoxGeometry(0.026, 0.0014, 0.0016),
          this.materials.get('polished-brass')
        );
        mArm.position.set(0.013, -0.008, 0);
        const mStem = new THREE.Mesh(
          new THREE.CylinderGeometry(0.0008, 0.0008, 0.008, 8),
          this.materials.get('polished-brass')
        );
        mStem.position.set(0.026, -0.004, 0);
        const mTex = createCelestialBodyTexture('moon');
        moonMesh = new THREE.Mesh(
          new THREE.SphereGeometry(0.0042, 20, 16),
          new THREE.MeshStandardMaterial({ map: mTex.map, roughness: 0.8 })
        );
        moonMesh.position.set(0.026, 0, 0);
        moonPivot.add(mArm, mStem, moonMesh);
        planetHolder.add(moonPivot);
      }

      // Subtle reference marker showing astronomical vs mechanical divergence in Error Demo
      const ghostMarker = new THREE.Mesh(
        new THREE.TorusGeometry(p.orrerySphereRadiusM * 1.45, 0.0016, 10, 24),
        new THREE.MeshBasicMaterial({ color: '#B33A32', transparent: true, opacity: 0.85 })
      );
      ghostMarker.rotation.x = Math.PI / 2;
      ghostMarker.position.set(p.orreryRadiusM, sunY, 0);
      ghostMarker.visible = false;
      this.orreryGroup.add(ghostMarker);

      // Orbital path ellipse ring (fades in smoothly during Astronomy Mode)
      const orbitPts: THREE.Vector3[] = [];
      const segs = 96;
      for (let s = 0; s < segs; s++) {
        const a = (s / segs) * Math.PI * 2;
        orbitPts.push(new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)));
      }
      const orbitRing = new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints(orbitPts),
        new THREE.LineBasicMaterial({
          color: p.key === 'earth' ? '#6FA3DC' : '#C6A66B',
          transparent: true,
          opacity: 0.0
        })
      );
      orbitRing.position.set(0, sunY, 0);
      orbitRing.scale.setScalar(p.orreryRadiusM);
      this.astronomyExtrasGroup.add(orbitRing);

      this.orreryGroup.add(pivotGroup);

      const mechPeriod = this.gearTrain.getPeriodDays(p.gearId);
      const ppm = (Math.abs(mechPeriod - p.orbitalPeriodDays) / p.orbitalPeriodDays) * 1e6;

      this.registerPart({
        id: `planet_${p.key}`,
        code: `02.0${idx + 2}`,
        name: `${p.name} & Radial Orrery Arm`,
        assembly: 'orrery',
        material: 'Polished brass arm & hand-painted celestial sphere',
        object: pivotGroup,
        homePos: pivotGroup.position.clone(),
        explodeOffset: new THREE.Vector3(0, 0.78 + idx * 0.055, 0),
        explodeStage: 4,
        connectedTo: `${p.name} Concentric Tube Wheel (${this.gearTrain.getNode(p.gearId)?.code})`,
        purpose: `Articulated radial arm carrying ${p.name} at a mechanical period of ${mechPeriod.toFixed(2)} days.`,
        education: {
          discover: `${p.name} orbits the Sun every ${p.orbitalPeriodDays.toFixed(1)} Earth days at a mean distance of ${p.semiMajorAxisAU.toFixed(2)} AU (axial tilt ${p.axialTiltDeg}°).`,
          understand: `Mounted on its dedicated concentric brass sleeve, ${p.name} is driven mechanically through a 4-gear prime-factored compound reduction train.`,
          investigate: `Mechanical period: ${mechPeriod.toFixed(4)} d vs Astronomical: ${p.orbitalPeriodDays.toFixed(4)} d (error: ${ppm.toFixed(2)} ppm). Eccentricity e = ${p.eccentricity}.`
        }
      });

      this.planetRigs.set(p.key, {
        key: p.key,
        pivotGroup,
        armGroup,
        armBar,
        armStem,
        planetHolder,
        planetMesh,
        ghostMarker,
        orbitRing,
        axisLine,
        tubeRadius,
        baseY: collarY,
        moonPivot,
        moonMesh
      });
    });
  }

  // ===========================================================================
  // FRAME UPDATE — SYNCHRONIZES ALL 6 ASSEMBLIES TO SIMULATION FRAME
  // ===========================================================================
  public update(frame: SimulationFrame, realDeltaSec: number): void {
    // 1. Update every gear in the GearTrain directly from closed-form kinematic angles
    for (const node of this.gearTrain.getAllNodes()) {
      const visual = this.gearVisuals.get(node.id);
      if (!visual) continue;
      if (node.axis === 'z') {
        visual.rotation.z = node.angle;
      } else if (node.axis === 'y') {
        // Y-axis gears were rotated -PI/2 around X, so local Z rotation spins around world +Y!
        visual.rotation.order = 'XYZ';
        visual.rotation.x = -Math.PI / 2;
        visual.rotation.y = node.angle;
        visual.rotation.z = 0;
      }
    }

    // 2. Deadbeat Anchor Escapement & Compensated Gridiron Pendulum
    this.anchorGroup.rotation.z = frame.escapement.anchorAngleRad;
    this.pendulumGroup.rotation.z = frame.pendulum.angleRad;
    // Reflect Watchmaker pendulum length adjustments visually on the brass bob
    const lenRatio = frame.pendulum.lengthMeters / 0.993621;
    this.pendulumBobGroup.position.y = -0.76 * (0.75 + 0.25 * lenRatio);

    // 3. Subtle click oscillation when winding or running
    this.clickPivot.rotation.z = Math.sin(frame.universeUtcMs * 0.002) * 0.015;

    // 4. Celestial Dial Hands & Rings
    this.secondHand.rotation.z = frame.hands.secondAngleRad;
    this.minuteHand.rotation.z = frame.hands.minuteAngleRad;
    this.hourHand.rotation.z = frame.hands.hourAngleRad;
    this.solar24Hand.rotation.z = frame.hands.hour24AngleRad + Math.PI; // 12 noon at top!
    this.utcHand.rotation.z = frame.hands.utc24AngleRad + Math.PI;
    this.siderealHand.rotation.z = frame.hands.siderealAngleRad;
    this.zodiacRingMesh.rotation.z = -frame.hands.siderealAngleRad;
    this.eotHand.rotation.z = frame.hands.equationOfTimeAngleRad;

    // Update sunrise/sunset daylight horizon arc on dial
    const daylightFrac = Math.max(0.05, Math.min(0.95, frame.astronomy.daylightHours / 24));
    this.daylightMaskMesh.scale.set(1, 1, 1);
    const noonAngle = Math.PI / 2;
    const halfArc = daylightFrac * Math.PI;
    this.daylightMaskMesh.rotation.z = noonAngle - halfArc;

    // Sub-dial hands
    this.weekdayHand.rotation.z = frame.calendar.weekdayAngleRad;
    this.powerReserveHand.rotation.z = (0.5 - frame.powerReserve.fraction) * Math.PI * 1.1;
    this.dateHand.rotation.z = frame.calendar.dateStarAngleRad;
    this.monthHand.rotation.z = frame.calendar.monthWheelAngleRad;
    this.leapHand.rotation.z = -((frame.calendar.leapCycleYear - 1) / 4) * Math.PI * 2;

    // Perpetual Calendar Grand Lever notch depression & 400-year Century Wheel
    this.grandLeverGroup.rotation.z = -frame.calendar.grandLeverDepth * 0.075;
    this.centuryWheelMesh.rotation.z = frame.calendar.centuryWheelAngleRad;

    // 5. 3D Lunar Sphere Terminator Shader (Sun direction rotated by exact lunar phase!)
    const activeLunarPhaseDeg =
      frame.calculationMode === 'mechanical'
        ? frame.lunarComparison.mechanicalPhaseFraction * 360
        : frame.astronomy.lunarPhaseDeg;
    const phaseRad = THREE.MathUtils.degToRad(activeLunarPhaseDeg);
    // phase 0 = New Moon (Sun behind Moon: z = -1), 90 = First Quarter (Sun from right: x = +1), 180 = Full Moon (Sun from front: z = +1)
    const moonMat = this.moonSphereMesh.material as THREE.ShaderMaterial;
    if (moonMat.uniforms?.uSunDir) {
      moonMat.uniforms.uSunDir.value.set(Math.sin(phaseRad), 0.08, -Math.cos(phaseRad)).normalize();
    }

    // Show subtle red reference error markers when comparing Mechanical vs Astronomical accuracy
    const showErrorComparison =
      frame.calculationMode === 'mechanical' || frame.activeDemo === 'accumulated-error';
    this.ghostLunarHand.visible = showErrorComparison;
    this.ghostSolarHand.visible = showErrorComparison;
    if (showErrorComparison) {
      const astroPhaseRad = THREE.MathUtils.degToRad(frame.astronomy.lunarPhaseDeg);
      this.ghostLunarHand.rotation.z = -astroPhaseRad;
      this.ghostSolarHand.rotation.z = -THREE.MathUtils.degToRad(frame.astronomy.solarLongitudeDeg);
    }

    // 6. Planetary Orrery & Smooth Instrument ↔ Astronomy View Blend
    const astroBlend = smootherstep(frame.astronomyBlend);
    const sunY = 0.655;

    // Slowly rotate the Sun
    this.sunMesh.rotation.y += realDeltaSec * 0.12;

    // Compute Earth's offset if user switched to Geocentric perspective in Astronomy Mode
    let geoOffsetX = 0;
    let geoOffsetZ = 0;
    if (astroBlend > 0.01 && !this.heliocentricView) {
      const earthData = PLANET_CATALOG[2];
      const earthLon = THREE.MathUtils.degToRad(frame.astronomy.planets.earth.heliocentricLongitudeDeg);
      const rE = THREE.MathUtils.lerp(earthData.orreryRadiusM, earthData.astroRadiusM, astroBlend);
      geoOffsetX = -Math.cos(earthLon) * rE * astroBlend;
      geoOffsetZ = Math.sin(earthLon) * rE * astroBlend;
    }
    this.orreryGroup.position.set(geoOffsetX, 0, geoOffsetZ);

    for (const p of PLANET_CATALOG) {
      const rig = this.planetRigs.get(p.key);
      if (!rig) continue;

      const drift = frame.planetaryDrifts[p.key];
      const activeLonDeg =
        frame.calculationMode === 'mechanical' ? drift.mechanicalLonDeg : drift.astronomicalLonDeg;
      const lonRad = THREE.MathUtils.degToRad(activeLonDeg);

      // Orbit rotation (+Y prograde counter-clockwise viewed from ecliptic north)
      rig.pivotGroup.rotation.y = lonRad;

      // Smoothly expand orbital radius & sphere scale in Astronomy View while retracting physical brass arms
      const rNow = THREE.MathUtils.lerp(p.orreryRadiusM, p.astroRadiusM, astroBlend);
      const sRatio = THREE.MathUtils.lerp(1.0, p.astroSphereRadiusM / p.orrerySphereRadiusM, astroBlend);
      const stemH = sunY - rig.baseY;

      rig.planetHolder.position.set(rNow, stemH, 0);
      rig.planetHolder.scale.setScalar(sRatio);

      // Hide physical radial brass arms smoothly as we enter expanded astronomical space
      rig.armGroup.visible = astroBlend < 0.72;
      rig.armGroup.scale.setScalar(1 - astroBlend * 0.45);

      // Axial spin (clamped cleanly at high Time Machine speeds to avoid aliasing)
      const spinDir = p.rotationPeriodHours < 0 ? -1 : 1;
      const spinRate = Math.min(2.5, Math.max(0.18, 24 / Math.abs(p.rotationPeriodHours)));
      rig.planetMesh.rotation.y += realDeltaSec * spinRate * spinDir * (frame.paused ? 0 : 0.65);

      // Earth's orbiting miniature Moon
      if (rig.moonPivot) {
        rig.moonPivot.rotation.y = phaseRad;
      }

      // Orbital path rings & axial tilt vectors fade in during Astronomy Mode
      const orbitMat = rig.orbitRing.material as THREE.LineBasicMaterial;
      orbitMat.opacity = astroBlend * 0.42;
      rig.orbitRing.scale.setScalar(rNow);
      rig.axisLine.visible = astroBlend > 0.35;

      // Reference astronomical ghost marker during Mechanical / Accumulated Error comparison
      rig.ghostMarker.visible = showErrorComparison && Math.abs(drift.errorDeg) > 0.25;
      if (rig.ghostMarker.visible) {
        const refRad = THREE.MathUtils.degToRad(drift.astronomicalLonDeg);
        rig.ghostMarker.position.set(Math.cos(refRad) * rNow, sunY, -Math.sin(refRad) * rNow);
        rig.ghostMarker.scale.setScalar(sRatio);
      }
    }

    // 7. Apply Choreographed 9-Stage Exploded View Displacements (0..1)
    this.applyExplodeChoreography(frame.explodeFactor);

    // 8. Apply Mechanical X-Ray Enclosure Transparency
    this.materials.setXRayFactor(frame.xrayFactor);
  }

  /**
   * Maps global `explodeFactor` (0..1 across the 8-second choreography) onto each of the 9
   * overlapping precision stages with quintic easing and zero bounce or clipping.
   */
  private applyExplodeChoreography(explodeFactor: number): void {
    const f = Math.max(0, Math.min(1, explodeFactor));
    for (const part of this.partsMap.values()) {
      // Stage 1 begins at f=0.00, Stage 9 finishes at f=1.00, overlapping smoothly
      const stageStart = ((part.explodeStage - 1) / 9) * 0.68;
      const stageSpan = 0.32;
      const localT = smootherstep((f - stageStart) / stageSpan);

      part.object.position.set(
        part.homePos.x + part.explodeOffset.x * localT,
        part.homePos.y + part.explodeOffset.y * localT,
        part.homePos.z + part.explodeOffset.z * localT
      );
    }
  }

  /**
   * Spins the physical winding crown visibly when winding or scrubbing Time Machine.
   */
  public spinWindingCrown(deltaRad: number): void {
    if (this.windingCrownGroup) {
      this.windingCrownGroup.rotation.x += deltaRad;
    }
  }

  /**
   * Highlights a selected component with a subtle museum bronze highlight.
   */
  public setSelectedPart(partId: string | null): void {
    if (this.selectedPartId === partId) return;

    // Restore previous materials
    for (const [mesh, mat] of this.originalMaterials.entries()) {
      mesh.material = mat;
    }
    this.originalMaterials.clear();
    this.selectedPartId = partId;

    if (!partId) return;
    const part = this.partsMap.get(partId);
    if (!part) return;

    part.object.traverse((child) => {
      const m = child as THREE.Mesh;
      if (m.isMesh && m.material !== this.materials.get('optical-glass')) {
        this.originalMaterials.set(m, m.material);
        m.material = this.materials.selectedHighlightMat;
      }
    });
  }

  /**
   * Isolates a specific subsystem during Exploded View or Inspection.
   */
  public setIsolatedAssembly(assembly: AssemblyId | 'all'): void {
    this.isolatedAssembly = assembly;
    for (const part of this.partsMap.values()) {
      if (assembly === 'all') {
        part.object.visible = true;
      } else {
        part.object.visible = part.assembly === assembly;
      }
    }
  }

  public getIsolatedAssembly(): AssemblyId | 'all' {
    return this.isolatedAssembly;
  }

  /**
   * Returns world-space bounding center & radius for smooth camera focus on any selected part.
   */
  public getPartWorldBounds(partId: string): { center: THREE.Vector3; radius: number } | null {
    const part = this.partsMap.get(partId);
    if (!part) return null;
    const box = new THREE.Box3().setFromObject(part.object);
    if (box.isEmpty()) return null;
    const sphere = new THREE.Sphere();
    box.getBoundingSphere(sphere);
    return { center: sphere.center, radius: Math.max(0.04, sphere.radius) };
  }

  private humanMaterialName(kind: MaterialKind): string {
    const map: Record<MaterialKind, string> = {
      'champagne-brass': 'Satin champagne brass',
      'hardened-steel': 'Polished hardened steel',
      'brushed-rhodium': 'Brushed rhodium-plated nickel silver',
      'blued-steel': 'Heat-blued steel',
      'synthetic-ruby': 'Synthetic ruby (corundum)',
      'ivory-enamel': 'Warm ivory grand feu enamel',
      'midnight-enamel': 'Midnight-blue enamel',
      'anodized-black': 'Satin-black anodized aluminum',
      'optical-glass': 'Low-reflection optical sapphire glass',
      'polished-brass': 'Polished brass',
      'darkened-steel': 'Darkened architectural steel'
    };
    return map[kind];
  }
}
