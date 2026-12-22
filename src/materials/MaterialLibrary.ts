import * as THREE from 'three';
import { MaterialKind } from '../mechanics/types.ts';
import {
  createRadialBrushedMaps,
  createGenevaStripeMaps,
  createMainDialTextures,
  createZodiacRingTexture,
  createPlaqueTextures
} from './ProceduralTextures.ts';

/**
 * Physically Based Material Library for KRONOS.
 * Every material responds convincingly to HDR studio lighting, brushed grain, and viewing angles.
 */
export class MaterialLibrary {
  private materials: Map<MaterialKind, THREE.MeshPhysicalMaterial> = new Map();
  private xrayTargetMaterials: THREE.MeshPhysicalMaterial[] = [];

  public readonly mainDialMat: THREE.MeshPhysicalMaterial;
  public readonly zodiacRingMat: THREE.MeshPhysicalMaterial;
  public readonly plaqueMat: THREE.MeshPhysicalMaterial;
  public readonly selectedHighlightMat: THREE.MeshPhysicalMaterial;
  public readonly powerFlowHighlightMat: THREE.MeshPhysicalMaterial;

  private disposables: Array<{ dispose(): void }> = [];

  constructor() {
    const radial = createRadialBrushedMaps(512);
    const geneva = createGenevaStripeMaps(512);
    const dialTex = createMainDialTextures();
    const zodiacTex = createZodiacRingTexture();
    const plaqueTex = createPlaqueTextures();

    this.disposables.push(
      radial.roughnessMap,
      radial.bumpMap,
      geneva.roughnessMap,
      geneva.bumpMap,
      dialTex.map,
      dialTex.bumpMap,
      zodiacTex,
      plaqueTex.map,
      plaqueTex.bumpMap
    );

    const register = (kind: MaterialKind, mat: THREE.MeshPhysicalMaterial, isXrayTarget = false) => {
      this.materials.set(kind, mat);
      this.disposables.push(mat);
      if (isXrayTarget) this.xrayTargetMaterials.push(mat);
      return mat;
    };

    // Main gears — Satin-finished champagne brass (#C6A66B)
    register(
      'champagne-brass',
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#C8A86C'),
        metalness: 0.94,
        roughness: 0.26,
        roughnessMap: radial.roughnessMap,
        bumpMap: radial.bumpMap,
        bumpScale: 0.0005,
        clearcoat: 0.14,
        clearcoatRoughness: 0.25,
        envMapIntensity: 1.15
      })
    );

    // Planetary arms & bezels — Polished brass
    register(
      'polished-brass',
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#D8BC82'),
        metalness: 0.97,
        roughness: 0.13,
        roughnessMap: radial.roughnessMap,
        bumpMap: radial.bumpMap,
        bumpScale: 0.0002,
        clearcoat: 0.25,
        clearcoatRoughness: 0.12,
        envMapIntensity: 1.3
      })
    );

    // Pinions & arbors — Polished hardened steel
    register(
      'hardened-steel',
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#CDD3DB'),
        metalness: 0.96,
        roughness: 0.17,
        roughnessMap: radial.roughnessMap,
        bumpMap: radial.bumpMap,
        bumpScale: 0.0003,
        clearcoat: 0.18,
        clearcoatRoughness: 0.18,
        envMapIntensity: 1.25
      })
    );

    // Structural plates — Brushed rhodium / nickel silver with Côtes de Genève
    register(
      'brushed-rhodium',
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#CFD6DF'),
        metalness: 0.88,
        roughness: 0.32,
        roughnessMap: geneva.roughnessMap,
        bumpMap: geneva.bumpMap,
        bumpScale: 0.0006,
        envMapIntensity: 0.92,
        transparent: false,
        opacity: 1.0
      }),
      true
    );

    // Darkened steel supporting members (enclosure pillars & frame)
    register(
      'darkened-steel',
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#272B31'),
        metalness: 0.85,
        roughness: 0.34,
        roughnessMap: geneva.roughnessMap,
        envMapIntensity: 1.0,
        transparent: false,
        opacity: 1.0
      }),
      true
    );

    // Screws & hands — Heat-blued steel (#21496C)
    register(
      'blued-steel',
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#1E4B73'),
        metalness: 0.91,
        roughness: 0.15,
        clearcoat: 0.45,
        clearcoatRoughness: 0.1,
        envMapIntensity: 1.35
      })
    );

    // Bearings — Synthetic ruby (corundum gemstone clearcoat, single-pass PBR)
    register(
      'synthetic-ruby',
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#B5163F'),
        emissive: new THREE.Color('#4A0518'),
        emissiveIntensity: 0.48,
        metalness: 0.14,
        roughness: 0.06,
        clearcoat: 1.0,
        clearcoatRoughness: 0.03,
        envMapIntensity: 1.7
      })
    );

    // Dial — Warm ivory enamel
    register(
      'ivory-enamel',
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#F3EFE4'),
        metalness: 0.02,
        roughness: 0.16,
        clearcoat: 0.88,
        clearcoatRoughness: 0.08,
        envMapIntensity: 0.9
      }),
      true
    );

    // Celestial dial — Midnight blue enamel (#101D35)
    register(
      'midnight-enamel',
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#101D35'),
        metalness: 0.08,
        roughness: 0.15,
        clearcoat: 0.92,
        clearcoatRoughness: 0.07,
        envMapIntensity: 1.05
      }),
      true
    );

    // Pedestal — Satin-black anodized aluminum (#111315)
    register(
      'anodized-black',
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#15171A'),
        metalness: 0.48,
        roughness: 0.44,
        clearcoat: 0.08,
        clearcoatRoughness: 0.4,
        envMapIntensity: 0.85
      })
    );

    // Protective cover — Low-reflection sapphire optical glass (single-pass museum AR glass)
    register(
      'optical-glass',
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#F0F6FF'),
        metalness: 0.06,
        roughness: 0.04,
        transparent: true,
        opacity: 0.065,
        clearcoat: 1.0,
        clearcoatRoughness: 0.02,
        reflectivity: 0.9,
        depthWrite: false,
        envMapIntensity: 1.6
      })
    );

    // Textured front celestial dial
    this.mainDialMat = new THREE.MeshPhysicalMaterial({
      map: dialTex.map,
      bumpMap: dialTex.bumpMap,
      bumpScale: 0.0012,
      metalness: 0.05,
      roughness: 0.18,
      clearcoat: 0.85,
      clearcoatRoughness: 0.08,
      envMapIntensity: 0.88,
      transparent: false,
      opacity: 1.0
    });
    this.disposables.push(this.mainDialMat);
    this.xrayTargetMaterials.push(this.mainDialMat);

    // Rotating zodiac ecliptic ring
    this.zodiacRingMat = new THREE.MeshPhysicalMaterial({
      map: zodiacTex,
      transparent: true,
      alphaTest: 0.05,
      metalness: 0.15,
      roughness: 0.22,
      clearcoat: 0.65,
      clearcoatRoughness: 0.12
    });
    this.disposables.push(this.zodiacRingMat);

    // Engraved brass manufacturer plaque
    this.plaqueMat = new THREE.MeshPhysicalMaterial({
      map: plaqueTex.map,
      bumpMap: plaqueTex.bumpMap,
      bumpScale: 0.0014,
      metalness: 0.9,
      roughness: 0.28,
      envMapIntensity: 1.1
    });
    this.disposables.push(this.plaqueMat);

    // Restrained selection highlight (subtle warm technical bronze glow)
    this.selectedHighlightMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#E3BC73'),
      emissive: new THREE.Color('#8F5E1A'),
      emissiveIntensity: 0.45,
      metalness: 0.9,
      roughness: 0.18
    });
    this.disposables.push(this.selectedHighlightMat);

    // Mechanical X-Ray energy flow highlight (restrained technical crimson/amber)
    this.powerFlowHighlightMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#D9A45B'),
      emissive: new THREE.Color('#B33A32'),
      emissiveIntensity: 0.35,
      metalness: 0.88,
      roughness: 0.22
    });
    this.disposables.push(this.powerFlowHighlightMat);
  }

  public get(kind: MaterialKind): THREE.MeshPhysicalMaterial {
    return this.materials.get(kind)!;
  }

  /**
   * Smoothly transitions structural plates, enclosure rings, and dial opacity for Mechanical X-Ray mode (0..1).
   */
  public setXRayFactor(factor: number): void {
    const f = Math.max(0, Math.min(1, factor));
    const transparent = f > 0.01;
    for (const mat of this.xrayTargetMaterials) {
      mat.transparent = transparent;
      mat.opacity = 1 - f * 0.84; // Retain 16% ghostly architectural silhouette
      mat.depthWrite = !transparent;
      mat.needsUpdate = true;
    }
  }

  public dispose(): void {
    for (const d of this.disposables) {
      d.dispose();
    }
  }
}
