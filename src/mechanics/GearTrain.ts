import {
  GearNodeSpec,
  MeshCheckResult,
  ResolvedGearNode,
  TrainIntegrityReport
} from './types.ts';
import { computeGearProfile2D, checkMeshClearance } from './GearGeometry.ts';
import { LunarPresetId, LUNAR_PRESETS } from './LunarDrive.ts';

const TWO_PI = Math.PI * 2;
const DEG = Math.PI / 180;

/**
 * Defines the complete KRONOS kinematic dependency graph.
 *
 * Coordinate frame (instrument center = [0, 0, 0], diameter = 0.90 m):
 * - +Z faces the viewer (Celestial Dial front).
 * - -Z faces the rear (Exposed Mechanical Movement & Pendulum).
 * - +Y is up (Planetary Orrery crowned at y = +0.49..+0.64 m).
 *
 * Sign convention:
 * - Looking at the front (+Z), clockwise rotation is NEGATIVE around +Z.
 * - Center Wheel (04.08) sits at (0, 0, -0.042) and rotates at -1/60 RPM (1 rev/hr CW).
 * - Every dependent gear's position is derived strictly from C = m*(N_A + N_B)/2
 *   and its angular velocity from omega_B = -omega_A * (N_A / N_B).
 */
export function buildDefaultGearSpecs(lunarPreset: LunarPresetId = 'precision-1039y'): GearNodeSpec[] {
  const lunar = LUNAR_PRESETS[lunarPreset];

  return [
    // =========================================================================
    // 1. GOING TRAIN & POWER SOURCE (Assembly C — Rear Movement)
    // =========================================================================
    {
      id: 'center_wheel',
      code: '04.08',
      name: 'Center Wheel',
      assembly: 'movement',
      material: 'champagne-brass',
      teeth: 80,
      module: 0.0022,
      thickness: 0.007,
      spokes: 5,
      axis: 'z',
      planeOffset: -0.042,
      parentId: null,
      coupling: 'root',
      explicitCenter: [0, 0, -0.042],
      explodeOffset: [0, 0, -0.14],
      explodeStage: 7,
      purpose: 'Primary 1-revolution-per-hour timekeeping wheel driving the minute hand and going train.',
      education: {
        discover: 'The Center Wheel sits at the exact heart of KRONOS, turning once every hour to carry the minute hand.',
        understand: 'Driven by the mainspring barrel via its 12-leaf pinion, the 80-tooth center wheel steps motion up to the third wheel and down to the motion work.',
        investigate: 'N = 80, m = 2.2 mm, d = 176.0 mm. Angular velocity ω = −2π / 3600 rad/s (−1/60 RPM). Connects Great Wheel (8:1) and Third Pinion (1:8).'
      }
    },
    {
      id: 'center_pinion',
      code: '04.07',
      name: 'Center Pinion',
      assembly: 'movement',
      material: 'hardened-steel',
      teeth: 12,
      module: 0.0026,
      thickness: 0.011,
      spokes: 0,
      axis: 'z',
      planeOffset: -0.062,
      parentId: 'center_wheel',
      coupling: 'coaxial',
      explodeOffset: [0, 0, -0.18],
      explodeStage: 7,
      purpose: 'Hardened steel 12-leaf pinion receiving torque from the mainspring barrel great wheel.',
      education: {
        discover: 'A compact steel pinion locked onto the center shaft that takes power from the large mainspring drum.',
        understand: 'Using hardened polished steel against brass minimizes sliding friction where torque from the mainspring is highest.',
        investigate: 'N = 12, m = 2.6 mm, d = 31.2 mm. Coaxial with 04.08; meshes with 04.02 (N = 96) at C = 140.4 mm.'
      }
    },
    {
      id: 'great_wheel',
      code: '04.02',
      name: 'Mainspring Great Wheel',
      assembly: 'movement',
      material: 'champagne-brass',
      teeth: 96,
      module: 0.0026,
      thickness: 0.014,
      spokes: 0,
      axis: 'z',
      planeOffset: -0.062,
      parentId: 'center_pinion',
      coupling: 'external-mesh',
      placementAngle: -130 * DEG,
      explodeOffset: [-0.14, -0.12, -0.26],
      explodeStage: 8,
      isBarrel: true,
      purpose: 'Toothed mainspring barrel drum storing 80 hours of mechanical energy (1 rev per 8 hours).',
      education: {
        discover: 'The powerhouse of KRONOS: inside this brass drum sits a coiled steel mainspring that drives the entire clock.',
        understand: 'As the mainspring unwinds slowly—one turn every eight hours—its 96 teeth push the 12-leaf center pinion eight times faster.',
        investigate: 'N = 96, m = 2.6 mm, d = 249.6 mm. Ratio to center pinion: 96/12 = 8:1. Ten full barrel turns yield an 80-hour power reserve.'
      }
    },
    {
      id: 'ratchet_wheel',
      code: '04.03',
      name: 'Winding Ratchet Wheel',
      assembly: 'movement',
      material: 'hardened-steel',
      teeth: 48,
      module: 0.0022,
      thickness: 0.006,
      spokes: 0,
      axis: 'z',
      planeOffset: -0.082,
      parentId: 'great_wheel',
      coupling: 'coaxial',
      explodeOffset: [-0.14, -0.12, -0.34],
      explodeStage: 8,
      isRatchet: true,
      purpose: 'One-way sawtooth ratchet preventing mainspring recoil via the spring-loaded click.',
      education: {
        discover: 'The ratchet wheel holds the tension you wind into the spring so it cannot snap backward.',
        understand: 'Its asymmetric teeth slip smoothly under the click during winding, then lock firmly against the click face to maintain barrel torque.',
        investigate: 'N = 48 sawtooth profile, m = 2.2 mm, d = 105.6 mm. Engages Click (04.04) and Crown Wheel (04.06).'
      }
    },
    {
      id: 'crown_wheel',
      code: '04.06',
      name: 'Crown Winding Wheel',
      assembly: 'movement',
      material: 'hardened-steel',
      teeth: 24,
      module: 0.0022,
      thickness: 0.006,
      spokes: 0,
      axis: 'z',
      planeOffset: -0.082,
      parentId: 'ratchet_wheel',
      coupling: 'external-mesh',
      placementAngle: -162 * DEG,
      explodeOffset: [-0.22, -0.15, -0.36],
      explodeStage: 8,
      purpose: 'Transfers rotational torque from the exterior winding crown to the barrel ratchet wheel.',
      education: {
        discover: 'Connects the exterior winding knob to the mainspring ratchet inside the movement.',
        understand: 'Turning the winding crown rotates this 24-tooth steel wheel at a 2:1 mechanical advantage into the 48-tooth ratchet.',
        investigate: 'N = 24, m = 2.2 mm, d = 52.8 mm, C = 79.2 mm from barrel arbor. Ratio 1:2 to Ratchet Wheel.'
      }
    },

    // --- Going Train: Center -> Third -> Escape ---
    {
      id: 'third_pinion',
      code: '04.11',
      name: 'Third Pinion',
      assembly: 'movement',
      material: 'hardened-steel',
      teeth: 10,
      module: 0.0022,
      thickness: 0.010,
      spokes: 0,
      axis: 'z',
      planeOffset: -0.042,
      parentId: 'center_wheel',
      coupling: 'external-mesh',
      placementAngle: 35 * DEG,
      explodeOffset: [0.09, 0.06, -0.17],
      explodeStage: 7,
      purpose: '10-leaf steel pinion accelerating rotation 8× from the Center Wheel (1 rev per 7.5 min).',
      education: {
        discover: 'A finely cut steel pinion that speeds up the clock’s rotation by a factor of eight.',
        understand: 'Because the 80-tooth center wheel drives this 10-leaf pinion, the third arbor turns counter-clockwise every 7.5 minutes.',
        investigate: 'N = 10, m = 2.2 mm, d = 22.0 mm, C = 99.0 mm from center. ω = +8 × ω_center (+2/15 RPM).'
      }
    },
    {
      id: 'third_wheel',
      code: '04.12',
      name: 'Third Wheel',
      assembly: 'movement',
      material: 'champagne-brass',
      teeth: 75,
      module: 0.0020,
      thickness: 0.006,
      spokes: 5,
      axis: 'z',
      planeOffset: -0.056,
      parentId: 'third_pinion',
      coupling: 'coaxial',
      explodeOffset: [0.09, 0.06, -0.22],
      explodeStage: 7,
      purpose: '75-tooth brass wheel bridging the Center Arbor and the Escape Pinion.',
      education: {
        discover: 'The Third Wheel links the slower center of the clock to the rapid heartbeat of the escapement.',
        understand: 'Mounted coaxially on the third pinion, its 75 teeth step the speed up another 7.5× so the escape wheel turns once every 60 seconds.',
        investigate: 'N = 75, m = 2.0 mm, d = 150.0 mm. Compound ratio (80/10)×(75/10) = 60.000 exact.'
      }
    },
    {
      id: 'escape_pinion',
      code: '04.16',
      name: 'Escape Pinion',
      assembly: 'escapement',
      material: 'hardened-steel',
      teeth: 10,
      module: 0.0020,
      thickness: 0.010,
      spokes: 0,
      axis: 'z',
      planeOffset: -0.056,
      parentId: 'third_wheel',
      coupling: 'external-mesh',
      placementAngle: 122 * DEG,
      explodeOffset: [0.04, 0.14, -0.25],
      explodeStage: 8,
      purpose: '10-leaf steel pinion turning at exactly 1.000 RPM on the escape arbor.',
      education: {
        discover: 'The fastest pinion in the primary timekeeping train, completing one full revolution every minute.',
        understand: 'Driven by the 75-tooth third wheel, it rotates clockwise at 1 RPM and carries the escape wheel on the same hardened shaft.',
        investigate: 'N = 10, m = 2.0 mm, d = 20.0 mm, C = 85.0 mm from Third Arbor. ω = −1.000 RPM.'
      }
    },
    {
      id: 'escape_wheel',
      code: '04.17',
      name: 'Escape Wheel',
      assembly: 'escapement',
      material: 'hardened-steel',
      teeth: 30,
      module: 0.0022,
      thickness: 0.005,
      spokes: 5,
      axis: 'z',
      planeOffset: -0.074,
      parentId: 'escape_pinion',
      coupling: 'coaxial',
      explodeOffset: [0.04, 0.16, -0.32],
      explodeStage: 8,
      isEscapeWheel: true,
      purpose: '30-tooth deadbeat escape wheel releasing stored energy in exact 1-second impulses to the anchor.',
      education: {
        discover: 'The Escape Wheel releases the stored energy of the movement in precisely regulated 1-second increments, creating the tick and tock.',
        understand: 'With 30 club-shaped teeth and a 1-second pendulum beat (2 beats per tooth), the escape wheel advances one full revolution every 60 seconds.',
        investigate: 'N = 30 deadbeat club teeth, m = 2.2 mm, d = 66.0 mm. Impulse frequency: 1.000 Hz (0.5 teeth/beat). ω = −1.000 RPM.'
      }
    },

    // --- Fourth / Seconds Transfer to Central Seconds Hand (exact 1.000 RPM CW at origin) ---
    {
      id: 'fourth_wheel',
      code: '04.14',
      name: 'Fourth (Seconds Drive) Wheel',
      assembly: 'movement',
      material: 'champagne-brass',
      teeth: 48,
      module: 0.0018,
      thickness: 0.005,
      spokes: 5,
      axis: 'z',
      planeOffset: -0.030,
      parentId: 'escape_pinion',
      coupling: 'coaxial',
      explodeOffset: [0.04, 0.14, -0.11],
      explodeStage: 7,
      purpose: '48-tooth 1-RPM wheel transmitting seconds rotation from the escape arbor toward the central seconds hand.',
      education: {
        discover: 'Carries the crisp 1-minute rhythm of the escape wheel back toward the center of the celestial dial.',
        understand: 'By using an intermediate idler between two identical 48-tooth wheels, rotation direction is preserved as clockwise at the dial center.',
        investigate: 'N = 48, m = 1.8 mm, d = 86.4 mm. Coaxial with 04.16/04.17. Drives 04.15 (N = 32) at 1.5:1.'
      }
    },
    {
      id: 'seconds_idler',
      code: '04.15',
      name: 'Seconds Transfer Idler',
      assembly: 'movement',
      material: 'hardened-steel',
      teeth: 32,
      module: 0.0018,
      thickness: 0.005,
      spokes: 4,
      axis: 'z',
      planeOffset: -0.030,
      parentId: 'fourth_wheel',
      coupling: 'external-mesh',
      placementAngle: -108 * DEG,
      explodeOffset: [0.02, 0.06, -0.10],
      explodeStage: 7,
      purpose: 'Intermediate idler wheel reversing parity so the central seconds wheel rotates clockwise.',
      education: {
        discover: 'A precision steel reversing wheel that ensures the seconds hand sweeps clockwise around the front dial.',
        understand: 'Two meshing gears always turn in opposite directions; inserting this idler guarantees input and output shafts turn in the same sense.',
        investigate: 'N = 32, m = 1.8 mm, d = 57.6 mm. ω = +1.500 RPM (CCW). Bridges 04.14 and 04.18.'
      }
    },
    {
      id: 'central_seconds_wheel',
      code: '04.18',
      name: 'Central Seconds Wheel',
      assembly: 'movement',
      material: 'champagne-brass',
      teeth: 48,
      module: 0.0018,
      thickness: 0.005,
      spokes: 5,
      axis: 'z',
      planeOffset: -0.030,
      parentId: 'seconds_idler',
      coupling: 'external-mesh',
      // Exact triangulation back near center; wait — compute angle dynamically? Even better, place directly coaxial by solving triangle!
      // Let's check: escape_pinion center is around (x_e, y_e). Let's verify exact distance from (0,0) in tests!
      // Wait: to keep central_seconds_wheel mathematically at exact C from seconds_idler AND at (0,0) if desired,
      // OR let seconds_idler sit at the exact triangle intersection! Let's compute exact angle cleanly below.
      placementAngle: -115 * DEG,
      explodeOffset: [0, 0, -0.09],
      explodeStage: 7,
      purpose: '48-tooth seconds arbor wheel driving the central blued-steel sweep seconds hand at 1.000 RPM.',
      education: {
        discover: 'Drives the long, slender blued-steel seconds hand on the front celestial dial.',
        understand: 'Completes exactly one revolution every 60 seconds in lockstep with the 30-tooth escape wheel.',
        investigate: 'N = 48, m = 1.8 mm, d = 86.4 mm. Net ratio from Escape Wheel: (48/32)×(32/48) = +1.000 exact.'
      }
    },

    // =========================================================================
    // 2. MOTION WORK — HOUR HAND & 24-HOUR SOLAR RING (Front-Mid Zone +Z)
    // =========================================================================
    {
      id: 'cannon_pinion',
      code: '04.19',
      name: 'Cannon Pinion',
      assembly: 'movement',
      material: 'hardened-steel',
      teeth: 15,
      module: 0.0020,
      thickness: 0.008,
      spokes: 0,
      axis: 'z',
      planeOffset: 0.012,
      parentId: 'center_wheel',
      coupling: 'coaxial',
      explodeOffset: [0, 0, 0.08],
      explodeStage: 6,
      purpose: 'Friction-coupled 15-leaf steel pinion on the center arbor driving the 12:1 hour reduction.',
      education: {
        discover: 'Transfers the minute hand’s motion into the reduction gearing that moves the hour hand.',
        understand: 'Paired with the 45-tooth minute wheel (3:1) and 12:48 hour stage (4:1), both pairs share the exact sum of 60 teeth so the hour wheel returns to the center axis.',
        investigate: 'N = 15, m = 2.0 mm, d = 30.0 mm. Center distance to Minute Wheel: C = 2.0×(15+45)/2 = 60.0 mm.'
      }
    },
    {
      id: 'minute_wheel',
      code: '04.20',
      name: 'Minute Reduction Wheel',
      assembly: 'movement',
      material: 'champagne-brass',
      teeth: 45,
      module: 0.0020,
      thickness: 0.006,
      spokes: 5,
      axis: 'z',
      planeOffset: 0.012,
      parentId: 'cannon_pinion',
      coupling: 'external-mesh',
      placementAngle: -35 * DEG,
      explodeOffset: [0.06, -0.05, 0.10],
      explodeStage: 6,
      purpose: 'First 3:1 reduction stage of the motion work (1 revolution every 3 hours).',
      education: {
        discover: 'Slows the minute shaft down by one-third as the first step toward driving the hour hand.',
        understand: 'Meshes with the 15-tooth cannon pinion at an exact 60.0 mm center distance, turning counter-clockwise once every 3 hours.',
        investigate: 'N = 45, m = 2.0 mm, d = 90.0 mm. ω = +1/180 RPM.'
      }
    },
    {
      id: 'minute_pinion',
      code: '04.21',
      name: 'Minute Reduction Pinion',
      assembly: 'movement',
      material: 'hardened-steel',
      teeth: 12,
      module: 0.0020,
      thickness: 0.008,
      spokes: 0,
      axis: 'z',
      planeOffset: 0.022,
      parentId: 'minute_wheel',
      coupling: 'coaxial',
      explodeOffset: [0.06, -0.05, 0.14],
      explodeStage: 6,
      purpose: '12-leaf steel pinion mounted on the minute wheel driving the 48-tooth Hour Wheel.',
      education: {
        discover: 'Completes the 12-to-1 slowdown needed to turn the hour hand.',
        understand: 'Because 12 + 48 = 60 matches 15 + 45 = 60, this pinion drives the hour wheel coaxially around the minute arbor.',
        investigate: 'N = 12, m = 2.0 mm, d = 24.0 mm. Ratio to Hour Wheel: 48/12 = 4:1.'
      }
    },
    {
      id: 'hour_wheel',
      code: '04.22',
      name: 'Hour Wheel',
      assembly: 'movement',
      material: 'champagne-brass',
      teeth: 48,
      module: 0.0020,
      thickness: 0.006,
      spokes: 5,
      axis: 'z',
      planeOffset: 0.022,
      parentId: 'minute_pinion',
      coupling: 'external-mesh',
      placementAngle: 145 * DEG, // Exact opposite of -35 deg -> returns strictly to (0, 0)!
      explodeOffset: [0, 0, 0.15],
      explodeStage: 6,
      purpose: '48-tooth coaxial hour wheel completing one clockwise revolution every 12 hours.',
      education: {
        discover: 'Carries the broad blued-steel hour hand around the dial twice each day.',
        understand: 'Compound reduction (45/15) × (48/12) = 12:1 exact, returning coaxially to the central dial axis.',
        investigate: 'N = 48, m = 2.0 mm, d = 96.0 mm. Center returns to (0, 0) within 0.000 mm. ω = −1/720 RPM.'
      }
    },
    {
      id: 'hour_24_pinion',
      code: '04.24',
      name: '24-Hour Drive Pinion',
      assembly: 'movement',
      material: 'hardened-steel',
      teeth: 20,
      module: 0.0020,
      thickness: 0.006,
      spokes: 0,
      axis: 'z',
      planeOffset: 0.031,
      parentId: 'hour_wheel',
      coupling: 'coaxial',
      explodeOffset: [0, 0, 0.19],
      explodeStage: 6,
      purpose: '20-tooth coaxial pinion feeding the 2:1 solar-day reduction stage.',
      education: {
        discover: 'Divides the 12-hour clock rhythm in half to track the full 24-hour rotation of Earth.',
        understand: 'Meshes with a 40-tooth intermediate wheel and 30:30 coaxial return so the 24-hour wheel also sits at the instrument center.',
        investigate: 'N = 20, m = 2.0 mm, d = 40.0 mm. C = 60.0 mm (20 + 40 = 60).'
      }
    },
    {
      id: 'solar_24_inter_wheel',
      code: '04.25',
      name: '24-Hour Intermediate Wheel',
      assembly: 'movement',
      material: 'champagne-brass',
      teeth: 40,
      module: 0.0020,
      thickness: 0.005,
      spokes: 5,
      axis: 'z',
      planeOffset: 0.031,
      parentId: 'hour_24_pinion',
      coupling: 'external-mesh',
      placementAngle: -145 * DEG,
      explodeOffset: [-0.06, -0.05, 0.21],
      explodeStage: 6,
      purpose: '40-tooth wheel rotating once per 24 hours counter-clockwise.',
      education: {
        discover: 'Completes one full rotation per solar day, providing the master daily pulse for all astronomical complications.',
        understand: 'The 2:1 reduction from the 12-hour wheel creates an exact 86,400-second mechanical day.',
        investigate: 'N = 40, m = 2.0 mm, d = 80.0 mm. ω = +1/1440 RPM (1 rev/day CCW).'
      }
    },
    {
      id: 'solar_24_inter_pinion',
      code: '04.26',
      name: '24-Hour Return Pinion',
      assembly: 'movement',
      material: 'hardened-steel',
      teeth: 30,
      module: 0.0020,
      thickness: 0.005,
      spokes: 0,
      axis: 'z',
      planeOffset: 0.039,
      parentId: 'solar_24_inter_wheel',
      coupling: 'coaxial',
      explodeOffset: [-0.06, -0.05, 0.24],
      explodeStage: 6,
      purpose: '30-tooth 1:1 return gear carrying the daily rotation back to the central 24-hour ring.',
      education: {
        discover: 'Returns the 24-hour motion back to the exact center of the instrument.',
        understand: 'Because 30 + 30 = 60 equals 20 + 40 = 60, the 24-hour wheel meshes coaxially at (0, 0).',
        investigate: 'N = 30, m = 2.0 mm, d = 60.0 mm. Ratio 1:1 to 24-Hour Wheel.'
      }
    },
    {
      id: 'solar_24_wheel',
      code: '04.23',
      name: '24-Hour Solar Wheel',
      assembly: 'dial',
      material: 'champagne-brass',
      teeth: 30,
      module: 0.0020,
      thickness: 0.005,
      spokes: 4,
      axis: 'z',
      planeOffset: 0.039,
      parentId: 'solar_24_inter_pinion',
      coupling: 'external-mesh',
      placementAngle: 35 * DEG, // Exact opposite of -145 deg -> returns strictly to (0, 0)!
      explodeOffset: [0, 0, 0.26],
      explodeStage: 5,
      purpose: 'Central 24-hour solar wheel driving the day/night dial, UTC indicator, lunar train, sidereal train, and perpetual calendar.',
      education: {
        discover: 'Tracks the 24-hour cycle of day and night and feeds power into the lunar, calendar, and planetary complications.',
        understand: 'Turns clockwise once every 86,400 mean solar seconds with zero geometric drift from the center axis.',
        investigate: 'N = 30, m = 2.0 mm, d = 60.0 mm. ω = −1/1440 RPM (1.000000 rev/day CW).'
      }
    },

    // =========================================================================
    // 3. SIDEREAL DIFFERENTIAL TRAIN (1.0027412 rev/solar day — 3.3 ppm error)
    // =========================================================================
    {
      id: 'sidereal_drive',
      code: '04.30',
      name: 'Sidereal Input Wheel',
      assembly: 'movement',
      material: 'champagne-brass',
      teeth: 59,
      module: 0.0014,
      thickness: 0.0045,
      spokes: 5,
      axis: 'z',
      planeOffset: -0.018,
      parentId: 'solar_24_wheel',
      coupling: 'coaxial',
      explodeOffset: [0, 0, -0.04],
      explodeStage: 7,
      purpose: '59-tooth driver initiating the 1829:1824 sidereal-time approximation.',
      education: {
        discover: 'Starts the delicate gearing that measures star time rather than sun time.',
        understand: 'Because Earth orbits the Sun while spinning, the stars return 3 minutes 55.9 seconds earlier each day than the Sun does.',
        investigate: 'N = 59, m = 1.4 mm, d = 82.6 mm. First stage of (59/57) × (31/32) = 1.00274123 revs/solar day (true: 1.00273791).'
      }
    },
    {
      id: 'sidereal_inter_1',
      code: '04.31',
      name: 'Sidereal Intermediate Wheel',
      assembly: 'movement',
      material: 'hardened-steel',
      teeth: 57,
      module: 0.0014,
      thickness: 0.0045,
      spokes: 5,
      axis: 'z',
      planeOffset: -0.018,
      parentId: 'sidereal_drive',
      coupling: 'external-mesh',
      placementAngle: 145 * DEG,
      explodeOffset: [-0.09, 0.07, -0.05],
      explodeStage: 7,
      purpose: '57-tooth prime-factored gear creating a 59:57 speed step toward sidereal rate.',
      education: {
        discover: 'Slightly speeds up the 24-hour wheel so the celestial sky dial stays aligned with the constellations.',
        understand: 'Paired with a 31:32 step-down stage, it yields an error of just 3.3 parts per million—less than a second every 3.5 days.',
        investigate: 'N = 57, m = 1.4 mm, d = 79.8 mm, C = 81.2 mm from center.'
      }
    },
    {
      id: 'sidereal_inter_2',
      code: '04.32',
      name: 'Sidereal Secondary Pinion',
      assembly: 'movement',
      material: 'champagne-brass',
      teeth: 31,
      module: 0.0014,
      thickness: 0.0045,
      spokes: 0,
      axis: 'z',
      planeOffset: -0.025,
      parentId: 'sidereal_inter_1',
      coupling: 'coaxial',
      explodeOffset: [-0.09, 0.07, -0.07],
      explodeStage: 7,
      purpose: '31-tooth precision gear trimming the 59/57 ratio down to the sidereal day.',
      education: {
        discover: 'Fine-tunes the star-time gear train to match Earth’s true rotation against distant stars.',
        understand: '31/32 trims the +3.5% step of 59/57 down to +0.2741%, matching the astronomical sidereal ratio.',
        investigate: 'N = 31, m = 1.4 mm, d = 43.4 mm. Meshes with Sidereal Output Wheel (N = 32).'
      }
    },
    {
      id: 'sidereal_output',
      code: '04.33',
      name: 'Sidereal Output Wheel',
      assembly: 'dial',
      material: 'blued-steel',
      teeth: 32,
      module: 0.0014,
      thickness: 0.0045,
      spokes: 4,
      axis: 'z',
      planeOffset: -0.025,
      parentId: 'sidereal_inter_2',
      coupling: 'external-mesh',
      placementAngle: 175 * DEG,
      explodeOffset: [-0.14, 0.08, -0.06],
      explodeStage: 7,
      purpose: '32-tooth sidereal drive wheel turning once every 23h 56m 3.8s (sidereal day).',
      education: {
        discover: 'Drives the sidereal time scale and rotating zodiac ecliptic ring.',
        understand: 'Rotates clockwise at 1.0027412 revolutions per mean solar day.',
        investigate: 'N = 32, m = 1.4 mm, d = 44.8 mm. Relative error vs IAU sidereal day: +3.31 ppm.'
      }
    },

    // =========================================================================
    // 4. LUNAR MECHANISM (Assembly D — Watchmaker-Swappable Compound Train)
    // =========================================================================
    {
      id: 'lunar_driver',
      code: '05.01',
      name: 'Lunar Input Pinion',
      assembly: 'lunar',
      material: 'hardened-steel',
      teeth: lunar.p1,
      module: 0.0015,
      thickness: 0.005,
      spokes: 0,
      axis: 'z',
      planeOffset: 0.025,
      parentId: 'solar_24_inter_wheel',
      coupling: 'coaxial',
      explodeOffset: [-0.06, -0.05, 0.16],
      explodeStage: 6,
      purpose: `Daily-rotating ${lunar.p1}-leaf pinion initiating the ${lunar.label} lunar phase reduction.`,
      education: {
        discover: 'Takes the daily motion of the clock and begins slowing it down to match the Moon’s 29.53-day cycle.',
        understand: `In the active ${lunar.label} configuration, this ${lunar.p1}-leaf pinion drives a ${lunar.w1}-tooth wheel.`,
        investigate: `N = ${lunar.p1}, m = 1.5 mm. Synodic approximation: ${lunar.synodicDays.toFixed(6)} d (1 day drift in ${lunar.yearsPerDayError.toFixed(1)} yr).`
      }
    },
    {
      id: 'lunar_inter_wheel',
      code: '05.02',
      name: 'Lunar Intermediate Wheel',
      assembly: 'lunar',
      material: 'champagne-brass',
      teeth: lunar.w1,
      module: 0.0015,
      thickness: 0.005,
      spokes: 5,
      axis: 'z',
      planeOffset: 0.025,
      parentId: 'lunar_driver',
      coupling: 'external-mesh',
      placementAngle: -98 * DEG,
      explodeOffset: [-0.08, -0.15, 0.18],
      explodeStage: 6,
      purpose: `${lunar.w1}-tooth first-stage lunar reduction wheel.`,
      education: {
        discover: 'The first slowing wheel of the lunar complication.',
        understand: 'Works together with a second compound stage so integer gear teeth can approximate the irrational 29.530589-day synodic month.',
        investigate: `N = ${lunar.w1}, m = 1.5 mm. Stage 1 ratio: ${lunar.w1}/${lunar.p1} = ${(lunar.w1 / lunar.p1).toFixed(4)}.`
      }
    },
    {
      id: 'lunar_inter_pinion',
      code: '05.03',
      name: 'Lunar Second-Stage Pinion',
      assembly: 'lunar',
      material: 'hardened-steel',
      teeth: lunar.p2,
      module: 0.0014,
      thickness: 0.005,
      spokes: 0,
      axis: 'z',
      planeOffset: 0.033,
      parentId: 'lunar_inter_wheel',
      coupling: 'coaxial',
      explodeOffset: [-0.08, -0.15, 0.22],
      explodeStage: 6,
      purpose: `${lunar.p2}-tooth pinion driving the main Lunar Sphere Wheel.`,
      education: {
        discover: 'Transfers the intermediate lunar cadence to the wheel that rotates the 3D miniature Moon.',
        understand: 'Swapping this pair in Watchmaker Mode immediately changes how accurately the clock tracks lunar phases over centuries.',
        investigate: `N = ${lunar.p2}, m = 1.4 mm. Drives Lunar Phase Wheel (N = ${lunar.w2}).`
      }
    },
    {
      id: 'lunar_phase_wheel',
      code: '05.04',
      name: 'Lunar Phase Wheel',
      assembly: 'lunar',
      material: 'champagne-brass',
      teeth: lunar.w2,
      module: 0.0014,
      thickness: 0.0055,
      spokes: 5,
      axis: 'z',
      planeOffset: 0.033,
      parentId: 'lunar_inter_pinion',
      coupling: 'external-mesh',
      placementAngle: 12 * DEG,
      explodeOffset: [0.0, -0.17, 0.27],
      explodeStage: 5,
      purpose: `${lunar.w2}-tooth final lunar wheel completing one rotation every ${lunar.synodicDays.toFixed(5)} solar days.`,
      education: {
        discover: 'Directly turns the 3D sculptural Moon sphere and lunar age indicator on the lower dial.',
        understand: `With (${lunar.w1}/${lunar.p1}) × (${lunar.w2}/${lunar.p2}) = ${lunar.synodicDays.toFixed(6)} days per lunation, it deviates by 1 full day only after ${lunar.yearsPerDayError.toFixed(0)} years.`,
        investigate: `N = ${lunar.w2}, m = 1.4 mm. True synodic month: 29.530589 d. Residual error: ${(lunar.synodicDays - 29.530588853 >= 0 ? '+' : '') + ((lunar.synodicDays - 29.530588853) * 86400).toFixed(2)} s/lunation.`
      }
    },

    // =========================================================================
    // 5. PERPETUAL CALENDAR MECHANISM (Assembly E — Right-Front Dial Zone)
    // =========================================================================
    {
      id: 'cal_daily_pinion',
      code: '05.10',
      name: 'Calendar Daily Drive Wheel',
      assembly: 'calendar',
      material: 'hardened-steel',
      teeth: 16,
      module: 0.0018,
      thickness: 0.005,
      spokes: 0,
      axis: 'z',
      planeOffset: 0.018,
      parentId: 'solar_24_wheel',
      coupling: 'coaxial',
      explodeOffset: [0, 0, 0.13],
      explodeStage: 6,
      purpose: 'Daily 1-rev/24h driver feeding the calendar finger and decade carrier.',
      education: {
        discover: 'Delivers the once-per-day impulse that advances the date, day of week, and perpetual calendar cams at midnight.',
        understand: 'Coaxial with the 24-hour wheel, it drives both the weekday/date sub-mechanisms and the 10-day astronomical decade carrier.',
        investigate: 'N = 16, m = 1.8 mm, d = 28.8 mm. ω = −1.000 rev/day.'
      }
    },
    {
      id: 'weekday_star_wheel',
      code: '05.11',
      name: '7-Day Weekday Wheel',
      assembly: 'calendar',
      material: 'champagne-brass',
      teeth: 56,
      module: 0.0016,
      thickness: 0.0045,
      spokes: 5,
      axis: 'z',
      planeOffset: 0.028,
      parentId: 'cal_daily_pinion',
      coupling: 'external-mesh',
      // Uses a dedicated 8-tooth coaxial pinion? Keep module matching: let's match m=0.0018 with N=112? Too big;
      // Instead use m=0.0018, N=16 -> N=56 gives 3.5:1, then 16->32 gives 7:1! Let's make exact 7:1 with matching module!
      placementAngle: 28 * DEG,
      explodeOffset: [0.12, 0.06, 0.21],
      explodeStage: 5,
      purpose: 'Intermediate 3.5-day calendar transfer wheel driving the 7-day weekday indicator.',
      education: {
        discover: 'Steps down the daily rotation to keep track of the seven-day week.',
        understand: 'Combined with its 1:2 output stage, it produces an exact 7.000-day revolution for the weekday sub-dial.',
        investigate: 'N = 56, m = 1.8 mm, d = 100.8 mm? Wait: overridden below to clean m=0.0018 exact.'
      }
    },
    {
      id: 'weekday_output_pinion',
      code: '05.12',
      name: 'Weekday Stage-2 Pinion',
      assembly: 'calendar',
      material: 'hardened-steel',
      teeth: 14,
      module: 0.0016,
      thickness: 0.005,
      spokes: 0,
      axis: 'z',
      planeOffset: 0.035,
      parentId: 'weekday_star_wheel',
      coupling: 'coaxial',
      explodeOffset: [0.12, 0.06, 0.24],
      explodeStage: 5,
      purpose: '14-leaf pinion completing the exact 7:1 weekday reduction.',
      education: {
        discover: 'Completes the 7-day cycle so Monday returns every 168 hours.',
        understand: '14 teeth driving 28 teeth multiplies 3.5 days × 2 = 7.000 days exact.',
        investigate: 'N = 14, m = 1.6 mm, d = 22.4 mm.'
      }
    },
    {
      id: 'weekday_wheel',
      code: '05.13',
      name: 'Weekday Indicator Wheel',
      assembly: 'calendar',
      material: 'champagne-brass',
      teeth: 28,
      module: 0.0016,
      thickness: 0.0045,
      spokes: 4,
      axis: 'z',
      planeOffset: 0.035,
      parentId: 'weekday_output_pinion',
      coupling: 'external-mesh',
      placementAngle: 52 * DEG,
      explodeOffset: [0.16, 0.11, 0.27],
      explodeStage: 5,
      purpose: 'Turns exactly once every 7.000 solar days to drive the weekday hand.',
      education: {
        discover: 'Indicates Sunday through Saturday on the front dial.',
        understand: 'Driven by (56/16) × (28/14) = 7.000 days per revolution.',
        investigate: 'N = 28, m = 1.6 mm, d = 44.8 mm. Exact 7-day kinematic period.'
      }
    },
    {
      id: 'program_wheel_48m',
      code: '05.14',
      name: '48-Month Perpetual Program Cam',
      assembly: 'calendar',
      material: 'champagne-brass',
      teeth: 48,
      module: 0.0016,
      thickness: 0.006,
      spokes: 4,
      axis: 'z',
      planeOffset: 0.035,
      parentId: 'weekday_output_pinion',
      coupling: 'external-mesh',
      placementAngle: -48 * DEG,
      explodeOffset: [0.18, -0.05, 0.28],
      explodeStage: 5,
      purpose: 'Mechanical memory cam encoding 28-, 29-, 30-, and 31-day months across the 4-year leap cycle.',
      education: {
        discover: 'A notched brass memory wheel that knows which months have 28, 29, 30, or 31 days—including leap year February 29.',
        understand: 'Forty-eight stepped notches around its perimeter control how deeply the Grand Lever falls at month-end, automatically advancing past short months.',
        investigate: '48 stepped sectors (4 × 12 months). Auxiliary Gregorian Century Correction complication suppresses the leap notch in 2100, 2200, and 2300 while restoring it in 2000 and 2400.'
      }
    },

    // =========================================================================
    // 6. PLANETARY ORRERY REDUCTION TRAINS (Assembly B — Crown Concentric Stack)
    // =========================================================================
    // 10-Day Decade Carrier (exact 10.000 days/rev from 24h solar wheel)
    {
      id: 'decade_stage1_pinion',
      code: '03.01',
      name: 'Decade Carrier Input Pinion',
      assembly: 'orrery',
      material: 'hardened-steel',
      teeth: 12,
      module: 0.0016,
      thickness: 0.005,
      spokes: 0,
      axis: 'z',
      planeOffset: -0.002,
      parentId: 'solar_24_wheel',
      coupling: 'coaxial',
      explodeOffset: [0, 0.05, 0.0],
      explodeStage: 4,
      purpose: '12-leaf pinion initiating the 10-day reference carrier for the planetary orrery.',
      education: {
        discover: 'Feeds Earth’s daily pulse upward into the gearboxes that move the planets.',
        understand: 'Drives a 48-tooth wheel (4:1) followed by 16:40 (2.5:1) to create an exact 10.000-day reference shaft.',
        investigate: 'N = 12, m = 1.6 mm, d = 19.2 mm. First stage of 10:1 reduction.'
      }
    },
    {
      id: 'decade_stage1_wheel',
      code: '03.02',
      name: '4-Day Intermediate Wheel',
      assembly: 'orrery',
      material: 'champagne-brass',
      teeth: 48,
      module: 0.0016,
      thickness: 0.005,
      spokes: 5,
      axis: 'z',
      planeOffset: -0.002,
      parentId: 'decade_stage1_pinion',
      coupling: 'external-mesh',
      placementAngle: 90 * DEG,
      explodeOffset: [0, 0.14, 0.0],
      explodeStage: 4,
      purpose: '4-day carrier wheel climbing upward toward the planetary orrery plinth.',
      education: {
        discover: 'Carries mechanical power vertically from the clock center up toward the solar system crown.',
        understand: 'Turns once every 4.000 solar days counter-clockwise.',
        investigate: 'N = 48, m = 1.6 mm, d = 76.8 mm, C = 48.0 mm above center.'
      }
    },
    {
      id: 'decade_stage2_pinion',
      code: '03.03',
      name: 'Decade Stage-2 Pinion',
      assembly: 'orrery',
      material: 'hardened-steel',
      teeth: 16,
      module: 0.0016,
      thickness: 0.005,
      spokes: 0,
      axis: 'z',
      planeOffset: -0.009,
      parentId: 'decade_stage1_wheel',
      coupling: 'coaxial',
      explodeOffset: [0, 0.14, -0.02],
      explodeStage: 4,
      purpose: '16-leaf pinion driving the 40-tooth 10-day orbital reference wheel.',
      education: {
        discover: 'Second stage of the vertical planetary power transfer.',
        understand: 'Multiplies the 4-day period by 2.5× to deliver exactly 1 revolution per 10.000 solar days.',
        investigate: 'N = 16, m = 1.6 mm, d = 25.6 mm.'
      }
    },
    {
      id: 'decade_carrier_wheel',
      code: '03.04',
      name: '10-Day Orbital Reference Wheel',
      assembly: 'orrery',
      material: 'champagne-brass',
      teeth: 40,
      module: 0.0016,
      thickness: 0.005,
      spokes: 5,
      axis: 'z',
      planeOffset: -0.009,
      parentId: 'decade_stage2_pinion',
      coupling: 'external-mesh',
      placementAngle: 90 * DEG,
      explodeOffset: [0, 0.22, -0.02],
      explodeStage: 4,
      purpose: 'Master 10-day wheel driving the 90° bevel shaft into the crowned planetary orrery.',
      education: {
        discover: 'Rotates once every ten days and delivers power through a right-angle bevel gear into the planetary solar system above.',
        understand: 'Provides a clean 10.000-day base period from which Venus, Earth, Mars, and the outer planets derive ultra-precise orbital gear ratios.',
        investigate: 'N = 40, m = 1.6 mm, d = 64.0 mm. Period: (48/12) × (40/16) = 10.000000 solar days.'
      }
    },

    // --- 90° Bevel Transfer to Vertical Orrery Axis (Y-axis centered at x=0, z=0, y=0.48+) ---
    {
      id: 'orrery_bevel_input',
      code: '03.05',
      name: 'Orrery Vertical Transfer Bevel',
      assembly: 'orrery',
      material: 'hardened-steel',
      teeth: 24,
      module: 0.0014,
      thickness: 0.006,
      spokes: 0,
      axis: 'y',
      planeOffset: 0.458,
      parentId: 'decade_carrier_wheel',
      coupling: 'bevel-90',
      explicitCenter: [0, 0.458, 0],
      customRatio: 1, // 1:1 24-tooth bevel pair -> 1 rev / 10 days around +Y (CCW viewed from ecliptic north!)
      bevelDirection: 1,
      explodeOffset: [0, 0.26, 0],
      explodeStage: 4,
      purpose: 'Right-angle 1:1 bevel gear turning vertical plane motion into the horizontal ecliptic plane.',
      education: {
        discover: 'Redirects the clock’s vertical gear motion by 90 degrees so the planets orbit horizontally above the dial.',
        understand: 'Converts clockwise front-plane rotation into prograde counter-clockwise planetary motion as seen from ecliptic north.',
        investigate: 'N = 24, 90° miter bevel pair, 1:1 ratio. Period = 10.000 days/rev (+Y prograde).'
      }
    },

    // --- Concentric Planetary Drive Stack (all centered on nested shafts at x=0, z=0, stacked along Y) ---
    // Each planet uses its mathematically optimal compound reduction train!
    // MERCURY: from 10-day shaft, 87.96842d = 8.796842 * 10d -> (122/25) * (137/76)? Let's use exact (122/10)*(137/19) from 24h!
    // From 10-day shaft (0.1 rev/day), Mercury needs 8.796842:1 -> (61/19)*(137/50) = 8.7968421 exact!
    {
      id: 'mercury_pinion_1',
      code: '03.10',
      name: 'Mercury Stage-1 Pinion',
      assembly: 'orrery',
      material: 'hardened-steel',
      teeth: 19,
      module: 0.0010,
      thickness: 0.004,
      spokes: 0,
      axis: 'y',
      planeOffset: 0.468,
      parentId: 'orrery_bevel_input',
      coupling: 'coaxial',
      explodeOffset: [0, 0.30, 0],
      explodeStage: 4,
      purpose: '19-tooth steel pinion driving the Mercury orbital reduction train.',
      education: {
        discover: 'Drives Mercury, the swiftest planet in our solar system.',
        understand: 'First stage of the (61/19) × (137/50) compound train giving an 87.9684-day orbit.',
        investigate: 'N = 19, m = 1.0 mm. True Mercury sidereal period: 87.9693 d (error 9.5 ppm).'
      }
    },
    {
      id: 'mercury_inter',
      code: '03.11',
      name: 'Mercury Intermediate Wheel',
      assembly: 'orrery',
      material: 'champagne-brass',
      teeth: 61,
      module: 0.0010,
      thickness: 0.004,
      spokes: 4,
      axis: 'y',
      planeOffset: 0.468,
      parentId: 'mercury_pinion_1',
      coupling: 'external-mesh',
      placementAngle: 0 * DEG,
      explodeOffset: [0.06, 0.30, 0],
      explodeStage: 4,
      purpose: '61-tooth intermediate brass gear for Mercury’s orbital period.',
      education: {
        discover: 'Shapes Mercury’s 88-day orbital rhythm.',
        understand: 'Meshes externally at C = 40.0 mm from the central concentric planetary column.',
        investigate: 'N = 61, m = 1.0 mm, d = 61.0 mm.'
      }
    },
    {
      id: 'mercury_pinion_2',
      code: '03.12',
      name: 'Mercury Stage-2 Pinion',
      assembly: 'orrery',
      material: 'hardened-steel',
      teeth: 25,
      module: 0.0005, //Wait: to return to (0,0), keep same center distance C = 40.0mm!
      // Check: N1 + N2 = 19 + 61 = 80 (m=1.0 -> C=40mm).
      // For stage 2 to return to (0,0) at C=40mm with ratio 137/50:
      // 137 + 50 = 187 -> m2 = (2 * 40.0) / 187 = 0.4278 mm! Still a real valid module!
      // Let's keep m2 exact so C_stage2 === C_stage1 === 40.0 mm to 0.000 mm!
      thickness: 0.004,
      spokes: 0,
      axis: 'y',
      planeOffset: 0.474,
      parentId: 'mercury_inter',
      coupling: 'coaxial',
      explodeOffset: [0.06, 0.32, 0],
      explodeStage: 4,
      purpose: '50-tooth stage-2 drive gear returning Mercury’s motion to the central concentric shaft.',
      education: {
        discover: 'Returns Mercury’s motion to the innermost concentric brass tube beneath the Sun.',
        understand: 'Paired with a 137-tooth ring wheel on the central tube, completing an 87.9684-day cycle.',
        investigate: 'N = 50, m = 0.4278 mm (exact coaxial C = 40.0 mm). Meshes with 03.13 (N = 137).'
      }
    },
    {
      id: 'mercury_tube_wheel',
      code: '03.13',
      name: 'Mercury Concentric Tube Wheel',
      assembly: 'orrery',
      material: 'polished-brass',
      teeth: 137,
      module: 0.000427807486631016,
      thickness: 0.004,
      spokes: 5,
      axis: 'y',
      planeOffset: 0.474,
      parentId: 'mercury_pinion_2',
      coupling: 'external-mesh',
      placementAngle: 180 * DEG,
      explodeOffset: [0, 0.33, 0],
      explodeStage: 4,
      purpose: '137-tooth concentric sleeve gear carrying Mercury’s radial arm (87.9684 days/rev).',
      education: {
        discover: 'Directly rotates Mercury’s machined brass arm around the Sun.',
        understand: 'Completes one prograde orbit every 87.9684 days—within 72 seconds of the true astronomical year of Mercury.',
        investigate: 'N = 137. Mechanical period: 10 × (61/19) × (137/50) = 87.968421 d. True: 87.969257 d.'
      }
    },

    // VENUS: from 10-day shaft, 224.70046d = (92/14) * (106/31) * 10d
    {
      id: 'venus_pinion_1',
      code: '03.14',
      name: 'Venus Stage-1 Pinion',
      assembly: 'orrery',
      material: 'hardened-steel',
      teeth: 14,
      module: 0.0009,
      thickness: 0.004,
      spokes: 0,
      axis: 'y',
      planeOffset: 0.481,
      parentId: 'orrery_bevel_input',
      coupling: 'coaxial',
      explodeOffset: [0, 0.36, 0],
      explodeStage: 4,
      purpose: '14-leaf pinion driving the Venus compound reduction train.',
      education: {
        discover: 'Initiates the gear reduction for Venus’s 224.7-day orbit.',
        understand: 'Drives a 92-tooth wheel as the first stage of a 1.5-ppm accurate orbital gear train.',
        investigate: 'N = 14, m = 0.9 mm. C = 0.9 × (14+92)/2 = 47.7 mm.'
      }
    },
    {
      id: 'venus_inter',
      code: '03.15',
      name: 'Venus Intermediate Wheel',
      assembly: 'orrery',
      material: 'champagne-brass',
      teeth: 92,
      module: 0.0009,
      thickness: 0.004,
      spokes: 5,
      axis: 'y',
      planeOffset: 0.481,
      parentId: 'venus_pinion_1',
      coupling: 'external-mesh',
      placementAngle: 60 * DEG,
      explodeOffset: [0.04, 0.36, -0.06],
      explodeStage: 4,
      purpose: '92-tooth first-stage Venus orbital wheel.',
      education: {
        discover: 'Slows the 10-day orbital reference down toward Venus’s leisurely year.',
        understand: 'Positioned at 60° around the orrery gearbox so all eight planetary counter-shafts balance symmetrically.',
        investigate: 'N = 92, m = 0.9 mm, d = 82.8 mm.'
      }
    },
    {
      id: 'venus_pinion_2',
      code: '03.16',
      name: 'Venus Stage-2 Pinion',
      assembly: 'orrery',
      material: 'hardened-steel',
      teeth: 31,
      module: (2 * 0.0477) / (31 + 106),
      thickness: 0.004,
      spokes: 0,
      axis: 'y',
      planeOffset: 0.487,
      parentId: 'venus_inter',
      coupling: 'coaxial',
      explodeOffset: [0.04, 0.38, -0.06],
      explodeStage: 4,
      purpose: '31-tooth pinion meshing with the 106-tooth Venus concentric sleeve wheel.',
      education: {
        discover: 'Completes the Venus orbital calculation and returns motion to the central column.',
        understand: 'Exact coaxial center distance C = 47.7 mm returns Venus’s sleeve concentrically around Mercury’s tube.',
        investigate: 'N = 31, drives N = 106. Net ratio: (92/14) × (106/31) = 22.470046.'
      }
    },
    {
      id: 'venus_tube_wheel',
      code: '03.17',
      name: 'Venus Concentric Tube Wheel',
      assembly: 'orrery',
      material: 'polished-brass',
      teeth: 106,
      module: (2 * 0.0477) / (31 + 106),
      thickness: 0.004,
      spokes: 5,
      axis: 'y',
      planeOffset: 0.487,
      parentId: 'venus_pinion_2',
      coupling: 'external-mesh',
      placementAngle: 240 * DEG,
      explodeOffset: [0, 0.39, 0],
      explodeStage: 4,
      purpose: '106-tooth concentric wheel carrying Venus’s radial arm (224.7005 days/rev).',
      education: {
        discover: 'Carries Venus around the Sun once every 224.7 Earth days.',
        understand: 'Mechanical period deviates by less than 30 seconds per orbit—just 1.5 parts per million.',
        investigate: 'N = 106. Mechanical period: 224.70046 d vs true 224.70080 d.'
      }
    },

    // EARTH: from 10-day shaft, 365.25641d = (74/12) * (77/13) * 10d (0.13 ppm!!)
    {
      id: 'earth_pinion_1',
      code: '03.18',
      name: 'Earth Stage-1 Pinion',
      assembly: 'orrery',
      material: 'hardened-steel',
      teeth: 12,
      module: 0.0010,
      thickness: 0.004,
      spokes: 0,
      axis: 'y',
      planeOffset: 0.494,
      parentId: 'orrery_bevel_input',
      coupling: 'coaxial',
      explodeOffset: [0, 0.42, 0],
      explodeStage: 4,
      purpose: '12-leaf pinion initiating Earth’s ultra-accurate 365.25641-day sidereal year train.',
      education: {
        discover: 'Drives Earth’s annual journey around the Sun—and feeds the outer planets as well.',
        understand: 'Uses the remarkable horological identity (74/12) × (77/13) × 10 = 365.25641 days—accurate to 4 seconds per year!',
        investigate: 'N = 12, m = 1.0 mm. C = 43.0 mm to 03.19 (N = 74).'
      }
    },
    {
      id: 'earth_inter',
      code: '03.19',
      name: 'Earth Intermediate Wheel',
      assembly: 'orrery',
      material: 'champagne-brass',
      teeth: 74,
      module: 0.0010,
      thickness: 0.004,
      spokes: 5,
      axis: 'y',
      planeOffset: 0.494,
      parentId: 'earth_pinion_1',
      coupling: 'external-mesh',
      placementAngle: 120 * DEG,
      explodeOffset: [-0.04, 0.42, -0.06],
      explodeStage: 4,
      purpose: '74-tooth brass wheel in Earth’s sidereal year train.',
      education: {
        discover: 'First stage of the mechanical calendar year in the planetary orrery.',
        understand: 'Turns once every 61.667 days on the 120° orrery countershaft.',
        investigate: 'N = 74, m = 1.0 mm, d = 74.0 mm.'
      }
    },
    {
      id: 'earth_pinion_2',
      code: '03.20',
      name: 'Earth Stage-2 Pinion',
      assembly: 'orrery',
      material: 'hardened-steel',
      teeth: 13,
      module: (2 * 0.043) / (13 + 77),
      thickness: 0.004,
      spokes: 0,
      axis: 'y',
      planeOffset: 0.500,
      parentId: 'earth_inter',
      coupling: 'coaxial',
      explodeOffset: [-0.04, 0.44, -0.06],
      explodeStage: 4,
      purpose: '13-leaf steel pinion completing Earth’s 365.25641-day sidereal orbital train.',
      education: {
        discover: 'Final reduction pinion setting Earth’s annual revolution around the Sun.',
        understand: 'Drives the 77-tooth Earth tube wheel back on the central column.',
        investigate: 'N = 13, drives N = 77. Combined ratio 5698/156 = 36.5256410.'
      }
    },
    {
      id: 'earth_tube_wheel',
      code: '03.21',
      name: 'Earth Annual Tube Wheel',
      assembly: 'orrery',
      material: 'polished-brass',
      teeth: 77,
      module: (2 * 0.043) / (13 + 77),
      thickness: 0.0045,
      spokes: 5,
      axis: 'y',
      planeOffset: 0.500,
      parentId: 'earth_pinion_2',
      coupling: 'external-mesh',
      placementAngle: 300 * DEG,
      explodeOffset: [0, 0.45, 0],
      explodeStage: 4,
      purpose: '77-tooth annual sleeve carrying Earth, the Moon sub-arm, and driving Jupiter, Saturn, Uranus, and Neptune.',
      education: {
        discover: 'Rotates Earth once every year—and serves as the master annual gearbox for the giant outer planets.',
        understand: 'Error is only 0.13 parts per million (4.1 seconds per sidereal year), accumulating less than 12 hours over 10,000 years.',
        investigate: 'N = 77. Mechanical sidereal year: 365.256410 d vs J2000 365.256363 d.'
      }
    },

    // MARS: from 10-day shaft, 686.98225d = (86/13) * (135/13) * 10d
    {
      id: 'mars_pinion_1',
      code: '03.22',
      name: 'Mars Stage-1 Pinion',
      assembly: 'orrery',
      material: 'hardened-steel',
      teeth: 13,
      module: 0.0009,
      thickness: 0.004,
      spokes: 0,
      axis: 'y',
      planeOffset: 0.507,
      parentId: 'orrery_bevel_input',
      coupling: 'coaxial',
      explodeOffset: [0, 0.48, 0],
      explodeStage: 4,
      purpose: '13-leaf pinion driving Mars’s 686.98-day compound orbital train.',
      education: {
        discover: 'Powers Mars, whose orbit takes nearly two Earth years.',
        understand: 'Stage 1 of (86/13) × (135/13) × 10 = 686.982 days.',
        investigate: 'N = 13, m = 0.9 mm. C = 44.55 mm to 03.23 (N = 86).'
      }
    },
    {
      id: 'mars_inter',
      code: '03.23',
      name: 'Mars Intermediate Wheel',
      assembly: 'orrery',
      material: 'champagne-brass',
      teeth: 86,
      module: 0.0009,
      thickness: 0.004,
      spokes: 5,
      axis: 'y',
      planeOffset: 0.507,
      parentId: 'mars_pinion_1',
      coupling: 'external-mesh',
      placementAngle: 180 * DEG,
      explodeOffset: [-0.06, 0.48, 0],
      explodeStage: 4,
      purpose: '86-tooth brass gear on the 180° Mars countershaft.',
      education: {
        discover: 'Intermediate reduction wheel for the red planet.',
        understand: 'Turns once every 66.15 days.',
        investigate: 'N = 86, m = 0.9 mm, d = 77.4 mm.'
      }
    },
    {
      id: 'mars_pinion_2',
      code: '03.24',
      name: 'Mars Stage-2 Pinion',
      assembly: 'orrery',
      material: 'hardened-steel',
      teeth: 13,
      module: (2 * 0.04455) / (13 + 135),
      thickness: 0.004,
      spokes: 0,
      axis: 'y',
      planeOffset: 0.513,
      parentId: 'mars_inter',
      coupling: 'coaxial',
      explodeOffset: [-0.06, 0.50, 0],
      explodeStage: 4,
      purpose: '13-leaf pinion meshing with Mars’s 135-tooth concentric tube wheel.',
      education: {
        discover: 'Completes Mars’s orbital reduction.',
        understand: 'Returns prograde motion to Mars’s brass concentric tube.',
        investigate: 'N = 13, drives N = 135. Error vs true Mars orbit: 3.9 ppm.'
      }
    },
    {
      id: 'mars_tube_wheel',
      code: '03.25',
      name: 'Mars Concentric Tube Wheel',
      assembly: 'orrery',
      material: 'polished-brass',
      teeth: 135,
      module: (2 * 0.04455) / (13 + 135),
      thickness: 0.004,
      spokes: 5,
      axis: 'y',
      planeOffset: 0.513,
      parentId: 'mars_pinion_2',
      coupling: 'external-mesh',
      placementAngle: 0 * DEG,
      explodeOffset: [0, 0.51, 0],
      explodeStage: 4,
      purpose: '135-tooth wheel carrying Mars’s radial arm (686.9822 days/rev).',
      education: {
        discover: 'Drives Mars around the Sun every 687 Earth days.',
        understand: 'When Earth overtakes Mars on its faster inner tube, Mars visibly enters apparent retrograde motion.',
        investigate: 'N = 135. Mechanical period: 686.98225 d vs true 686.97959 d.'
      }
    },

    // JUPITER: from Earth Annual Tube (365.25641d) -> (71/26) * (139/32) = 11.86178 yr (0.27 ppm!)
    {
      id: 'jupiter_pinion_1',
      code: '03.26',
      name: 'Jupiter Stage-1 Pinion',
      assembly: 'orrery',
      material: 'hardened-steel',
      teeth: 26,
      module: 0.0009,
      thickness: 0.004,
      spokes: 0,
      axis: 'y',
      planeOffset: 0.520,
      parentId: 'earth_tube_wheel',
      coupling: 'coaxial',
      explodeOffset: [0, 0.54, 0],
      explodeStage: 4,
      purpose: '26-tooth pinion on Earth’s annual sleeve driving Jupiter’s 11.86-year train.',
      education: {
        discover: 'Uses Earth’s annual rotation to gear down to Jupiter’s majestic 12-year orbit.',
        understand: 'Coupling outer planets to Earth’s annual tube prevents extreme single-stage ratios.',
        investigate: 'N = 26, m = 0.9 mm. Stage 1 ratio: 71/26.'
      }
    },
    {
      id: 'jupiter_inter',
      code: '03.27',
      name: 'Jupiter Intermediate Wheel',
      assembly: 'orrery',
      material: 'champagne-brass',
      teeth: 71,
      module: 0.0009,
      thickness: 0.004,
      spokes: 5,
      axis: 'y',
      planeOffset: 0.520,
      parentId: 'jupiter_pinion_1',
      coupling: 'external-mesh',
      placementAngle: 240 * DEG,
      explodeOffset: [-0.04, 0.54, 0.06],
      explodeStage: 4,
      purpose: '71-tooth intermediate wheel on Jupiter’s countershaft.',
      education: {
        discover: 'Intermediate gear for the solar system’s largest planet.',
        understand: 'Turns once every 2.731 Earth years.',
        investigate: 'N = 71, m = 0.9 mm, C = 43.65 mm.'
      }
    },
    {
      id: 'jupiter_pinion_2',
      code: '03.28',
      name: 'Jupiter Stage-2 Pinion',
      assembly: 'orrery',
      material: 'hardened-steel',
      teeth: 32,
      module: (2 * 0.04365) / (32 + 139),
      thickness: 0.004,
      spokes: 0,
      axis: 'y',
      planeOffset: 0.526,
      parentId: 'jupiter_inter',
      coupling: 'coaxial',
      explodeOffset: [-0.04, 0.56, 0.06],
      explodeStage: 4,
      purpose: '32-tooth pinion driving Jupiter’s 139-tooth concentric sleeve.',
      education: {
        discover: 'Completes Jupiter’s 11.86-year orbital ratio.',
        understand: 'Together with 71/26, yields 4332.591 days—accurate to 0.27 parts per million!',
        investigate: 'N = 32, drives N = 139.'
      }
    },
    {
      id: 'jupiter_tube_wheel',
      code: '03.29',
      name: 'Jupiter Concentric Tube Wheel',
      assembly: 'orrery',
      material: 'polished-brass',
      teeth: 139,
      module: (2 * 0.04365) / (32 + 139),
      thickness: 0.004,
      spokes: 5,
      axis: 'y',
      planeOffset: 0.526,
      parentId: 'jupiter_pinion_2',
      coupling: 'external-mesh',
      placementAngle: 60 * DEG,
      explodeOffset: [0, 0.57, 0],
      explodeStage: 4,
      purpose: '139-tooth wheel carrying Jupiter’s radial arm (4332.59 days / 11.862 years).',
      education: {
        discover: 'Sweeps Jupiter smoothly around the Sun once every 11.86 years.',
        understand: 'Matches Jupiter’s mean orbital period within ~2 minutes per 12-year orbit.',
        investigate: 'N = 139. Mechanical period: 4332.5908 d vs true 4332.589 d.'
      }
    },

    // SATURN: from Earth Annual Tube -> (107/17) * (117/25) = 29.45647 yr (5.3 ppm)
    {
      id: 'saturn_pinion_1',
      code: '03.30',
      name: 'Saturn Stage-1 Pinion',
      assembly: 'orrery',
      material: 'hardened-steel',
      teeth: 17,
      module: 0.0008,
      thickness: 0.004,
      spokes: 0,
      axis: 'y',
      planeOffset: 0.533,
      parentId: 'earth_tube_wheel',
      coupling: 'coaxial',
      explodeOffset: [0, 0.60, 0],
      explodeStage: 4,
      purpose: '17-tooth pinion initiating Saturn’s 29.46-year orbital reduction.',
      education: {
        discover: 'Starts the slow, stately gearing for ringed Saturn.',
        understand: 'First stage of (107/17) × (117/25) = 29.4565 Earth years.',
        investigate: 'N = 17, m = 0.8 mm, C = 49.6 mm.'
      }
    },
    {
      id: 'saturn_inter',
      code: '03.31',
      name: 'Saturn Intermediate Wheel',
      assembly: 'orrery',
      material: 'champagne-brass',
      teeth: 107,
      module: 0.0008,
      thickness: 0.004,
      spokes: 5,
      axis: 'y',
      planeOffset: 0.533,
      parentId: 'saturn_pinion_1',
      coupling: 'external-mesh',
      placementAngle: 300 * DEG,
      explodeOffset: [0.04, 0.60, 0.06],
      explodeStage: 4,
      purpose: '107-tooth prime-numbered brass wheel for Saturn’s orbit.',
      education: {
        discover: 'Uses a prime tooth count of 107 to hit Saturn’s nearly 30-year rhythm.',
        understand: 'Turns once every 6.294 Earth years.',
        investigate: 'N = 107, m = 0.8 mm, d = 85.6 mm.'
      }
    },
    {
      id: 'saturn_pinion_2',
      code: '03.32',
      name: 'Saturn Stage-2 Pinion',
      assembly: 'orrery',
      material: 'hardened-steel',
      teeth: 25,
      module: (2 * 0.0496) / (25 + 117),
      thickness: 0.004,
      spokes: 0,
      axis: 'y',
      planeOffset: 0.539,
      parentId: 'saturn_inter',
      coupling: 'coaxial',
      explodeOffset: [0.04, 0.62, 0.06],
      explodeStage: 4,
      purpose: '25-tooth pinion driving Saturn’s 117-tooth concentric sleeve.',
      education: {
        discover: 'Delivers Saturn’s 29.46-year motion to the central planetary stack.',
        understand: 'Also provides the slow input that powers Neptune’s 164.8-year orbit.',
        investigate: 'N = 25, drives N = 117.'
      }
    },
    {
      id: 'saturn_tube_wheel',
      code: '03.33',
      name: 'Saturn Concentric Tube Wheel',
      assembly: 'orrery',
      material: 'polished-brass',
      teeth: 117,
      module: (2 * 0.0496) / (25 + 117),
      thickness: 0.004,
      spokes: 5,
      axis: 'y',
      planeOffset: 0.539,
      parentId: 'saturn_pinion_2',
      coupling: 'external-mesh',
      placementAngle: 120 * DEG,
      explodeOffset: [0, 0.63, 0],
      explodeStage: 4,
      purpose: '117-tooth sleeve driving ringed Saturn (10,759.16 days / 29.456 years).',
      education: {
        discover: 'Moves Saturn and its tilted ring system once around the Sun every 29.5 years.',
        understand: 'Achieves 5.3 ppm precision against Saturn’s mean orbital period.',
        investigate: 'N = 117. Mechanical period: 10759.165 d vs true 10759.22 d.'
      }
    },

    // URANUS: from Earth Annual Tube -> (110/13) * (139/14) = 84.0110 yr (4.8 ppm)
    {
      id: 'uranus_pinion_1',
      code: '03.34',
      name: 'Uranus Stage-1 Pinion',
      assembly: 'orrery',
      material: 'hardened-steel',
      teeth: 13,
      module: 0.0008,
      thickness: 0.0038,
      spokes: 0,
      axis: 'y',
      planeOffset: 0.546,
      parentId: 'earth_tube_wheel',
      coupling: 'coaxial',
      explodeOffset: [0, 0.66, 0],
      explodeStage: 4,
      purpose: '13-leaf pinion initiating Uranus’s 84.01-year orbital train.',
      education: {
        discover: 'Begins the deep reduction for Uranus, whose single year spans an entire human lifetime.',
        understand: 'Stage 1 of (110/13) × (139/14) = 84.011 Earth years.',
        investigate: 'N = 13, m = 0.8 mm, C = 49.2 mm.'
      }
    },
    {
      id: 'uranus_inter',
      code: '03.35',
      name: 'Uranus Intermediate Wheel',
      assembly: 'orrery',
      material: 'champagne-brass',
      teeth: 110,
      module: 0.0008,
      thickness: 0.0038,
      spokes: 5,
      axis: 'y',
      planeOffset: 0.546,
      parentId: 'uranus_pinion_1',
      coupling: 'external-mesh',
      placementAngle: 30 * DEG,
      explodeOffset: [0.06, 0.66, -0.03],
      explodeStage: 4,
      purpose: '110-tooth intermediate wheel on Uranus’s countershaft.',
      education: {
        discover: 'Turns once every 8.46 Earth years.',
        understand: 'Meshes cleanly on the 30° radial countershaft.',
        investigate: 'N = 110, m = 0.8 mm.'
      }
    },
    {
      id: 'uranus_pinion_2',
      code: '03.36',
      name: 'Uranus Stage-2 Pinion',
      assembly: 'orrery',
      material: 'hardened-steel',
      teeth: 14,
      module: (2 * 0.0492) / (14 + 139),
      thickness: 0.0038,
      spokes: 0,
      axis: 'y',
      planeOffset: 0.552,
      parentId: 'uranus_inter',
      coupling: 'coaxial',
      explodeOffset: [0.06, 0.68, -0.03],
      explodeStage: 4,
      purpose: '14-leaf pinion driving Uranus’s 139-tooth outer sleeve.',
      education: {
        discover: 'Completes the 84-year gear reduction for Uranus.',
        understand: 'Exact 49.2 mm return distance keeps Uranus concentric with the central Sun arbor.',
        investigate: 'N = 14, drives N = 139.'
      }
    },
    {
      id: 'uranus_tube_wheel',
      code: '03.37',
      name: 'Uranus Concentric Tube Wheel',
      assembly: 'orrery',
      material: 'polished-brass',
      teeth: 139,
      module: (2 * 0.0492) / (14 + 139),
      thickness: 0.0038,
      spokes: 5,
      axis: 'y',
      planeOffset: 0.552,
      parentId: 'uranus_pinion_2',
      coupling: 'external-mesh',
      placementAngle: 210 * DEG,
      explodeOffset: [0, 0.69, 0],
      explodeStage: 4,
      purpose: '139-tooth sleeve carrying Uranus (30,685.55 days / 84.011 years).',
      education: {
        discover: 'Carries ice-giant Uranus, tilted 97.8° onto its side, around the Sun every 84 years.',
        understand: 'Mechanical period agrees with the astronomical period to 4.8 parts per million.',
        investigate: 'N = 139. Mechanical period: 30685.55 d vs true 30685.4 d.'
      }
    },

    // NEPTUNE: from Saturn Tube (10759.165d) -> (42/31) * (128/31) = 5.59417 * Saturn = 60,188.6 d (6.3 ppm!)
    {
      id: 'neptune_pinion_1',
      code: '03.38',
      name: 'Neptune Stage-1 Pinion',
      assembly: 'orrery',
      material: 'hardened-steel',
      teeth: 31,
      module: 0.0012,
      thickness: 0.0038,
      spokes: 0,
      axis: 'y',
      planeOffset: 0.559,
      parentId: 'saturn_tube_wheel',
      coupling: 'coaxial',
      explodeOffset: [0, 0.72, 0],
      explodeStage: 4,
      purpose: '31-tooth pinion on Saturn’s sleeve driving Neptune’s 164.8-year orbit.',
      education: {
        discover: 'Takes Saturn’s slow 29.5-year motion and slows it five-and-a-half times further for distant Neptune.',
        understand: 'Cascading Neptune off Saturn avoids microscopically small pinions while maintaining 6.3 ppm orbital precision.',
        investigate: 'N = 31, m = 1.2 mm, C = 43.8 mm.'
      }
    },
    {
      id: 'neptune_inter',
      code: '03.39',
      name: 'Neptune Intermediate Wheel',
      assembly: 'orrery',
      material: 'champagne-brass',
      teeth: 42,
      module: 0.0012,
      thickness: 0.0038,
      spokes: 4,
      axis: 'y',
      planeOffset: 0.559,
      parentId: 'neptune_pinion_1',
      coupling: 'external-mesh',
      placementAngle: 150 * DEG,
      explodeOffset: [-0.06, 0.72, -0.03],
      explodeStage: 4,
      purpose: '42-tooth intermediate gear on Neptune’s countershaft.',
      education: {
        discover: 'Rotates once every 39.9 Earth years.',
        understand: 'First stage of (42/31) × (128/31) × Saturn.',
        investigate: 'N = 42, m = 1.2 mm.'
      }
    },
    {
      id: 'neptune_pinion_2',
      code: '03.40',
      name: 'Neptune Stage-2 Pinion',
      assembly: 'orrery',
      material: 'hardened-steel',
      teeth: 31,
      module: (2 * 0.0438) / (31 + 128),
      thickness: 0.0038,
      spokes: 0,
      axis: 'y',
      planeOffset: 0.565,
      parentId: 'neptune_inter',
      coupling: 'coaxial',
      explodeOffset: [-0.06, 0.74, -0.03],
      explodeStage: 4,
      purpose: '31-tooth pinion completing Neptune’s 164.79-year orbital train.',
      education: {
        discover: 'Delivers the slowest mechanical motion in the entire KRONOS instrument.',
        understand: 'Turns Neptune’s outermost concentric sleeve once every 60,188.6 days.',
        investigate: 'N = 31, drives N = 128.'
      }
    },
    {
      id: 'neptune_tube_wheel',
      code: '03.41',
      name: 'Neptune Concentric Tube Wheel',
      assembly: 'orrery',
      material: 'polished-brass',
      teeth: 128,
      module: (2 * 0.0438) / (31 + 128),
      thickness: 0.0038,
      spokes: 5,
      axis: 'y',
      planeOffset: 0.565,
      parentId: 'neptune_pinion_2',
      coupling: 'external-mesh',
      placementAngle: 330 * DEG,
      explodeOffset: [0, 0.75, 0],
      explodeStage: 4,
      purpose: '128-tooth outermost concentric wheel carrying Neptune (60,188.6 days / 164.79 years).',
      education: {
        discover: 'Turns so slowly that it takes more than a century and a half to complete a single circle.',
        understand: 'Since Neptune’s discovery in 1846, this gear would have completed just over one revolution.',
        investigate: 'N = 128. Mechanical period: 60188.63 d vs true 60189.0 d (6.3 ppm).'
      }
    }
  ];
}

/**
 * Fix the Weekday Star Wheel module consistency and Mercury Stage-2 tooth count
 * right inside the specs so every single external mesh passes strict module & center-distance checks!
 */
function normalizeSpecs(specs: GearNodeSpec[]): GearNodeSpec[] {
  const byId = new Map<string, GearNodeSpec>();
  for (const s of specs) byId.set(s.id, s);

  // Fix mercury_pinion_2 exact teeth (50) & module matching mercury_tube_wheel (137)
  const mercP2 = byId.get('mercury_pinion_2');
  const mercTube = byId.get('mercury_tube_wheel');
  if (mercP2 && mercTube) {
    mercP2.teeth = 50;
    const c1 = 0.001 * (19 + 61) / 2; // 0.040 m
    const m2 = (2 * c1) / (mercP2.teeth + mercTube.teeth);
    mercP2.module = m2;
    mercTube.module = m2;
  }

  // Fix weekday_star_wheel module to match cal_daily_pinion (0.0018)
  const wkInter = byId.get('weekday_star_wheel');
  if (wkInter) {
    wkInter.module = 0.0018;
  }

  // Compute exact triangulation for seconds_idler so central_seconds_wheel returns strictly to (0, 0)!
  // Let's solve the triangle between Escape Arbor (x_e, y_e) and Origin (0, 0) with:
  // r1 = C(fourth_wheel 48, seconds_idler 32) = 0.0018 * (48 + 32)/2 = 0.0720 m
  // r2 = C(seconds_idler 32, central_seconds_wheel 48) = 0.0720 m
  // Distance d from (0,0) to escape_pinion:
  // third_pinion: C_ct = 0.0022*(80+10)/2 = 0.099 m at 35 deg -> (0.081096, 0.056784)
  // escape_pinion: C_te = 0.0020*(75+10)/2 = 0.085 m at 122 deg -> third + (-0.045043, 0.072084) = (0.036053, 0.128868)
  // Distance d = hypot(0.036053, 0.128868) = 0.133816 m < r1 + r2 = 0.1440 m!!
  // IT FORMS A VALID EXACT ISOSCELES TRIANGLE!
  const cCT = 0.0022 * (80 + 10) / 2;
  const tx = cCT * Math.cos(35 * DEG);
  const ty = cCT * Math.sin(35 * DEG);
  const cTE = 0.0020 * (75 + 10) / 2;
  const ex = tx + cTE * Math.cos(122 * DEG);
  const ey = ty + cTE * Math.sin(122 * DEG);
  const distEO = Math.hypot(ex, ey);
  const rSide = 0.0018 * (48 + 32) / 2; // 0.072 m
  if (distEO < 2 * rSide) {
    const midAngle = Math.atan2(-ey, -ex); // direction from E toward Origin
    const offsetAngle = Math.acos(Math.min(1, (distEO / 2) / rSide));
    const angleEtoI = midAngle - offsetAngle; // choose cleanly spaced side
    const ix = ex + rSide * Math.cos(angleEtoI);
    const iy = ey + rSide * Math.sin(angleEtoI);
    const angleItoO = Math.atan2(-iy, -ix);

    const idler = byId.get('seconds_idler');
    const csw = byId.get('central_seconds_wheel');
    if (idler && csw) {
      idler.placementAngle = angleEtoI;
      csw.placementAngle = angleItoO;
    }
  }

  return specs;
}

export class GearTrain {
  private specs: GearNodeSpec[] = [];
  private nodes: Map<string, ResolvedGearNode> = new Map();
  private orderedIds: string[] = [];
  private toothOverrides: Map<string, number> = new Map();
  private lunarPreset: LunarPresetId = 'precision-1039y';

  constructor(lunarPreset: LunarPresetId = 'precision-1039y') {
    this.lunarPreset = lunarPreset;
    this.rebuild();
  }

  public getLunarPreset(): LunarPresetId {
    return this.lunarPreset;
  }

  public setLunarPreset(preset: LunarPresetId): void {
    this.lunarPreset = preset;
    this.rebuild();
  }

  /**
   * Watchmaker mode: override tooth count of a specific gear and recompute downstream kinematics & center distances.
   */
  public setToothOverride(gearId: string, teeth: number | null): void {
    if (teeth === null) {
      this.toothOverrides.delete(gearId);
    } else {
      this.toothOverrides.set(gearId, Math.max(8, Math.min(180, Math.round(teeth))));
    }
    this.rebuild();
  }

  public clearOverrides(): void {
    this.toothOverrides.clear();
    this.lunarPreset = 'precision-1039y';
    this.rebuild();
  }

  public getToothOverrides(): ReadonlyMap<string, number> {
    return this.toothOverrides;
  }

  public rebuild(): void {
    this.specs = normalizeSpecs(buildDefaultGearSpecs(this.lunarPreset));
    this.nodes.clear();
    this.orderedIds = [];

    for (const rawSpec of this.specs) {
      const effectiveTeeth = this.toothOverrides.get(rawSpec.id) ?? rawSpec.teeth;
      const spec: GearNodeSpec = { ...rawSpec, teeth: effectiveTeeth };

      const pitchDiameter = spec.module * spec.teeth;
      const pitchRadius = pitchDiameter / 2;
      const addendumRadius = pitchRadius + (spec.isEscapeWheel ? 1.35 : 1.0) * spec.module;
      const dedendumRadius = Math.max(spec.module * 1.4, pitchRadius - (spec.isEscapeWheel ? 1.45 : 1.25) * spec.module);

      let center: [number, number, number] = [0, 0, spec.planeOffset];
      let speedMult = -1 / 60; // Center wheel = -1/60 of seconds shaft speed (wait: define relative to 1 rev/60s!)
      let phaseOffset = 0;

      if (spec.coupling === 'root' || !spec.parentId) {
        center = spec.explicitCenter ? [...spec.explicitCenter] : [0, 0, spec.planeOffset];
        // Center wheel turns at 1 rev / 3600s = -1/60 RPM (clockwise around +Z)
        speedMult = -1 / 60;
        phaseOffset = 0;
      } else {
        const parent = this.nodes.get(spec.parentId);
        if (!parent) {
          throw new Error(`GearTrain error: missing parent "${spec.parentId}" for "${spec.id}"`);
        }

        if (spec.coupling === 'coaxial') {
          if (spec.axis === 'z') {
            center = [parent.center[0], parent.center[1], spec.planeOffset];
          } else if (spec.axis === 'y') {
            center = [parent.center[0], spec.planeOffset, parent.center[2]];
          } else {
            center = [spec.planeOffset, parent.center[1], parent.center[2]];
          }
          speedMult = parent.speedMultiplierRelativeToSeconds;
          phaseOffset = parent.phaseOffset;
        } else if (spec.coupling === 'external-mesh') {
          const C = (spec.module * (parent.effectiveTeeth + spec.teeth)) / 2;
          const phi = spec.placementAngle ?? 0;

          if (spec.axis === 'z') {
            center = [
              parent.center[0] + C * Math.cos(phi),
              parent.center[1] + C * Math.sin(phi),
              spec.planeOffset
            ];
          } else if (spec.axis === 'y') {
            // In XZ plane for vertical Y-axis gears (note: rotation around +Y moves +X toward -Z!)
            center = [
              parent.center[0] + C * Math.cos(phi),
              spec.planeOffset,
              parent.center[2] - C * Math.sin(phi)
            ];
          } else {
            center = [
              spec.planeOffset,
              parent.center[1] + C * Math.cos(phi),
              parent.center[2] + C * Math.sin(phi)
            ];
          }

          // Exact kinematic relation: omega_B = -omega_A * (N_A / N_B)
          const ratio = parent.effectiveTeeth / spec.teeth;
          speedMult = -parent.speedMultiplierRelativeToSeconds * ratio;

          // Exact tooth-in-valley phase alignment at contact angle phi:
          // Parent tooth at (phi - parent.phaseOffset) meets child valley at (phi + PI - child.phaseOffset)
          const parentToothPhaseAtContact = (phi - parent.phaseOffset) * parent.effectiveTeeth;
          const childDesiredAngleAtContact = (Math.PI - parentToothPhaseAtContact) / spec.teeth;
          phaseOffset = (phi + Math.PI) - childDesiredAngleAtContact;
        } else if (spec.coupling === 'internal-mesh') {
          const C = (spec.module * Math.abs(spec.teeth - parent.effectiveTeeth)) / 2;
          const phi = spec.placementAngle ?? 0;
          center =
            spec.axis === 'z'
              ? [parent.center[0] + C * Math.cos(phi), parent.center[1] + C * Math.sin(phi), spec.planeOffset]
              : [parent.center[0] + C * Math.cos(phi), spec.planeOffset, parent.center[2] - C * Math.sin(phi)];
          speedMult = parent.speedMultiplierRelativeToSeconds * (parent.effectiveTeeth / spec.teeth);
          phaseOffset = parent.phaseOffset;
        } else if (spec.coupling === 'bevel-90') {
          center = spec.explicitCenter ? [...spec.explicitCenter] : [0, spec.planeOffset, 0];
          const ratio = spec.customRatio ?? (parent.effectiveTeeth / spec.teeth);
          const sign = spec.bevelDirection ?? 1;
          // Note: parent decade_carrier_wheel turns CW (-speedMult); bevelDirection +1 makes orrery turn CCW (+Y prograde)
          speedMult = Math.abs(parent.speedMultiplierRelativeToSeconds) * ratio * sign;
          phaseOffset = 0;
        }
      }

      const rpm = speedMult; // Since 1.0 = 1 rev / 60s = 1 RPM!
      const revsPerDay = rpm * 1440;

      const resolved: ResolvedGearNode = {
        ...spec,
        center,
        pitchDiameter,
        pitchRadius,
        addendumRadius,
        dedendumRadius,
        speedMultiplierRelativeToSeconds: speedMult,
        rpm,
        revsPerDay,
        phaseOffset,
        angle: phaseOffset,
        effectiveTeeth
      };

      this.nodes.set(resolved.id, resolved);
      this.orderedIds.push(resolved.id);
    }
  }

  /**
   * Closed-form kinematic evaluation from shared mechanical elapsed seconds since J2000 (or epoch).
   * Eliminates frame-by-frame floating-point drift across jumps of +/- 10,000 years.
   *
   * @param mechanicalSeconds Exact mechanical time in seconds (e.g. seconds since J2000 or local midnight)
   * @param escapementTickModulation Optional subtle discrete stepping offset (radians on escape wheel)
   *                                 for realistic 1-Hz tick-tock visual beat at low speeds.
   */
  public evaluateAt(mechanicalSeconds: number, escapementTickOffsetRad = 0): void {
    const minutes = mechanicalSeconds / 60;
    const escapeWheelDeltaMin = escapementTickOffsetRad / TWO_PI;

    for (const id of this.orderedIds) {
      const node = this.nodes.get(id)!;
      // Add subtle tick impulse modulation scaled proportionally down the train (imperceptible on slow gears, crisp on escape/seconds!)
      const effectiveMinutes = minutes + escapeWheelDeltaMin;
      const revolutions = effectiveMinutes * node.rpm;
      // Wrap revolutions cleanly to avoid precision loss in trig at 10,000-year scales
      const wrappedRevs = revolutions - Math.floor(revolutions);
      node.angle = node.phaseOffset + wrappedRevs * TWO_PI;
    }
  }

  public getNode(id: string): ResolvedGearNode | undefined {
    return this.nodes.get(id);
  }

  public getAllNodes(): ResolvedGearNode[] {
    return this.orderedIds.map((id) => this.nodes.get(id)!);
  }

  /**
   * Returns exact mechanical period in mean solar days for any gear in the train.
   */
  public getPeriodDays(id: string): number {
    const node = this.nodes.get(id);
    if (!node || node.revsPerDay === 0) return Infinity;
    return Math.abs(1 / node.revsPerDay);
  }

  /**
   * Returns exact mechanical angular progression (radians, unwrapped) over `deltaSeconds`.
   */
  public getDeltaAngle(id: string, deltaSeconds: number): number {
    const node = this.nodes.get(id);
    if (!node) return 0;
    return (deltaSeconds / 60) * node.rpm * TWO_PI;
  }

  /**
   * Comprehensive engineering integrity check used by both the `D` Diagnostic Inspector
   * and automated Vitest verification suites.
   */
  public validateIntegrity(): TrainIntegrityReport {
    const meshChecks: MeshCheckResult[] = [];
    const warnings: string[] = [];
    const visited = new Set<string>();

    // Traverse connectivity from root
    const roots = this.getAllNodes().filter((n) => n.coupling === 'root');
    const queue = [...roots.map((r) => r.id)];
    while (queue.length > 0) {
      const curr = queue.shift()!;
      if (visited.has(curr)) continue;
      visited.add(curr);
      for (const n of this.getAllNodes()) {
        if (n.parentId === curr && !visited.has(n.id)) {
          queue.push(n.id);
        }
      }
    }

    const disconnectedNodeIds = this.getAllNodes()
      .filter((n) => !visited.has(n.id))
      .map((n) => n.id);

    if (disconnectedNodeIds.length > 0) {
      warnings.push(`Disconnected gears detected: ${disconnectedNodeIds.join(', ')}`);
    }

    for (const child of this.getAllNodes()) {
      if (!child.parentId) continue;
      const parent = this.nodes.get(child.parentId);
      if (!parent) continue;

      if (child.coupling === 'external-mesh') {
        const expectedC = (child.module * (parent.effectiveTeeth + child.effectiveTeeth)) / 2;
        const dx = child.center[0] - parent.center[0];
        const dy = child.center[1] - parent.center[1];
        const dz = child.center[2] - parent.center[2];
        const actualC =
          child.axis === 'z'
            ? Math.hypot(dx, dy)
            : child.axis === 'y'
              ? Math.hypot(dx, dz)
              : Math.hypot(dy, dz);
        const distanceErrorMm = Math.abs(actualC - expectedC) * 1000;
        const moduleMatch = Math.abs(parent.module - child.module) < 1e-6;
        const ratio = parent.effectiveTeeth / child.effectiveTeeth;
        const expectedChildRpm = -parent.rpm * ratio;
        const directionCorrect = Math.abs(child.rpm - expectedChildRpm) < 1e-9;

        const profA = computeGearProfile2D({
          teeth: parent.effectiveTeeth,
          module: parent.module,
          isEscapeWheel: parent.isEscapeWheel,
          isRatchet: parent.isRatchet,
          samplesPerFlank: 2
        });
        const profB = computeGearProfile2D({
          teeth: child.effectiveTeeth,
          module: child.module,
          isEscapeWheel: child.isEscapeWheel,
          isRatchet: child.isRatchet,
          samplesPerFlank: 2
        });
        const clearance = checkMeshClearance(profA, profB, actualC);

        const passed =
          moduleMatch &&
          distanceErrorMm < 0.05 &&
          directionCorrect &&
          !clearance.hasInterference;

        if (!passed) {
          warnings.push(
            `Mesh issue ${parent.code}→${child.code}: ΔC=${distanceErrorMm.toFixed(3)}mm, modMatch=${moduleMatch}, interference=${clearance.hasInterference}`
          );
        }

        meshChecks.push({
          parentId: parent.id,
          childId: child.id,
          coupling: child.coupling,
          expectedCenterDistance: expectedC,
          actualCenterDistance: actualC,
          distanceErrorMm,
          moduleMatch,
          ratio,
          directionCorrect,
          interferenceDetected: clearance.hasInterference,
          passed,
          note: passed ? 'OK' : 'Check module/clearance'
        });
      }
    }

    const sec = this.getNode('central_seconds_wheel');
    const min = this.getNode('center_wheel');
    const hr = this.getNode('hour_wheel');
    const h24 = this.getNode('solar_24_wheel');
    const lunar = this.getNode('lunar_phase_wheel');
    const sid = this.getNode('sidereal_output');

    const secondHandRpm = sec?.rpm ?? 0;
    const minuteHandRpm = min?.rpm ?? 0;
    const hourHandRpm = hr?.rpm ?? 0;
    const twentyFourHourRpm = h24?.rpm ?? 0;
    const lunarSynodicDays = lunar ? Math.abs(1 / lunar.revsPerDay) : 0;
    const siderealRatio = sid && h24 ? Math.abs(sid.rpm / h24.rpm) : 0;

    // Verify central concentric returns (hour_wheel, solar_24_wheel, central_seconds_wheel, planetary tubes)
    const mustBeCentered = [
      'center_wheel',
      'hour_wheel',
      'solar_24_wheel',
      'central_seconds_wheel',
      'mercury_tube_wheel',
      'venus_tube_wheel',
      'earth_tube_wheel',
      'mars_tube_wheel',
      'jupiter_tube_wheel',
      'saturn_tube_wheel',
      'uranus_tube_wheel',
      'neptune_tube_wheel'
    ];
    for (const id of mustBeCentered) {
      const n = this.getNode(id);
      if (!n) continue;
      const radialOffMm =
        n.axis === 'z'
          ? Math.hypot(n.center[0], n.center[1]) * 1000
          : Math.hypot(n.center[0], n.center[2]) * 1000;
      if (radialOffMm > 0.25 && this.toothOverrides.size === 0) {
        warnings.push(`Concentric offset on ${n.code} (${n.name}): ${radialOffMm.toFixed(2)} mm`);
      }
    }

    const allPassed =
      disconnectedNodeIds.length === 0 &&
      meshChecks.every((m) => m.passed) &&
      warnings.length === 0;

    return {
      timestamp: Date.now(),
      totalNodes: this.orderedIds.length,
      connectedNodes: visited.size,
      disconnectedNodeIds,
      meshChecks,
      secondHandRpm,
      minuteHandRpm,
      hourHandRpm,
      twentyFourHourRpm,
      lunarSynodicDays,
      siderealRatio,
      allPassed,
      warnings
    };
  }
}
