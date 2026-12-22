import * as THREE from 'three';
import { createWalnutTextures } from '../materials/ProceduralTextures.ts';

export type ExhibitionTheme = 'white' | 'midnight' | 'atelier';

/**
 * Manages the Three Photorealistic Exhibition Environments:
 *  I.   Museum White (default seamless contemporary catalog studio)
 *  II.  Midnight Observatory (dramatic deep-blue observatory & rim lights)
 *  III. The Watchmaker's Atelier (dark walnut workbench, soft daylight, precision tools)
 */
export class EnvironmentManager {
  private scene: THREE.Scene;
  private renderer: THREE.WebGLRenderer;
  private pmrem: THREE.PMREMGenerator;

  private currentTheme: ExhibitionTheme = 'white';
  private envTargets: Partial<Record<ExhibitionTheme, THREE.WebGLRenderTarget>> = {};

  // Lighting rig
  private hemiLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private fillLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private accentLight: THREE.PointLight;

  // Stage meshes per theme
  private museumFloor: THREE.Mesh;
  private observatoryFloor: THREE.Mesh;
  private observatoryStars: THREE.Points;
  private atelierGroup: THREE.Group;

  constructor(scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
    this.scene = scene;
    this.renderer = renderer;
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.pmrem.compileEquirectangularShader();

    // Lights
    this.hemiLight = new THREE.HemisphereLight('#FFFFFF', '#D8D4CC', 0.9);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight('#FFFBF2', 2.4);
    this.keyLight.position.set(1.8, 3.2, 2.6);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 0.5;
    this.keyLight.shadow.camera.far = 10;
    this.keyLight.shadow.camera.left = -1.6;
    this.keyLight.shadow.camera.right = 1.6;
    this.keyLight.shadow.camera.top = 2.6;
    this.keyLight.shadow.camera.bottom = -0.6;
    this.keyLight.shadow.bias = -0.0003;
    this.keyLight.shadow.radius = 3.5;
    this.scene.add(this.keyLight);

    this.fillLight = new THREE.DirectionalLight('#DCE6F5', 0.95);
    this.fillLight.position.set(-2.5, 1.8, 1.4);
    this.scene.add(this.fillLight);

    this.rimLight = new THREE.DirectionalLight('#FFE4B8', 1.25);
    this.rimLight.position.set(-0.8, 2.2, -2.8);
    this.scene.add(this.rimLight);

    this.accentLight = new THREE.PointLight('#F5CE8C', 0.8, 6.0, 2);
    this.accentLight.position.set(0.6, 1.4, -0.9);
    this.scene.add(this.accentLight);

    // I. Museum White seamless cyclorama floor
    const museumGeo = new THREE.CircleGeometry(14, 64);
    const museumMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#F3F1EC'),
      roughness: 0.82,
      metalness: 0.02
    });
    this.museumFloor = new THREE.Mesh(museumGeo, museumMat);
    this.museumFloor.rotation.x = -Math.PI / 2;
    this.museumFloor.position.y = 0;
    this.museumFloor.receiveShadow = true;
    this.scene.add(this.museumFloor);

    // II. Midnight Observatory reflective plinth floor & subtle distant starfield
    const obsGeo = new THREE.CircleGeometry(14, 64);
    const obsMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#0A101C'),
      roughness: 0.24,
      metalness: 0.35
    });
    this.observatoryFloor = new THREE.Mesh(obsGeo, obsMat);
    this.observatoryFloor.rotation.x = -Math.PI / 2;
    this.observatoryFloor.position.y = 0;
    this.observatoryFloor.receiveShadow = true;
    this.observatoryFloor.visible = false;
    this.scene.add(this.observatoryFloor);

    this.observatoryStars = this.createStarfield();
    this.observatoryStars.visible = false;
    this.scene.add(this.observatoryStars);

    // III. Watchmaker's Atelier (walnut workbench + restrained precision tools)
    this.atelierGroup = this.createAtelierStage();
    this.atelierGroup.visible = false;
    this.scene.add(this.atelierGroup);

    this.setTheme('white');
  }

  private createStarfield(): THREE.Points {
    const count = 900;
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < count; i++) {
      const r = 12 + rand() * 14;
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(2 * rand() - 1);
      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = Math.abs(r * Math.cos(phi)) + 0.5;
      pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      const tint = 0.72 + rand() * 0.28;
      col[i * 3] = tint * (rand() > 0.7 ? 1.0 : 0.85);
      col[i * 3 + 1] = tint * 0.92;
      col[i * 3 + 2] = tint;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const mat = new THREE.PointsMaterial({
      size: 0.06,
      vertexColors: true,
      transparent: true,
      opacity: 0.72,
      depthWrite: false
    });
    return new THREE.Points(geo, mat);
  }

  private createAtelierStage(): THREE.Group {
    const group = new THREE.Group();
    const walnut = createWalnutTextures();

    const benchMat = new THREE.MeshPhysicalMaterial({
      map: walnut.map,
      roughnessMap: walnut.roughnessMap,
      bumpMap: walnut.bumpMap,
      bumpScale: 0.002,
      roughness: 0.52,
      metalness: 0.04,
      clearcoat: 0.22,
      clearcoatRoughness: 0.35
    });

    // Dark walnut workbench slab
    const bench = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.12, 2.4), benchMat);
    bench.position.set(0, -0.06, 0);
    bench.receiveShadow = true;
    group.add(bench);

    // Subtle leather work mat beneath the pedestal
    const matMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 0.62, 0.004, 64),
      new THREE.MeshStandardMaterial({ color: '#1E2420', roughness: 0.82, metalness: 0.04 })
    );
    matMesh.position.set(0, 0.002, 0);
    matMesh.receiveShadow = true;
    group.add(matMesh);

    const brassMat = new THREE.MeshPhysicalMaterial({
      color: '#C6A66B',
      metalness: 0.94,
      roughness: 0.22
    });
    const steelMat = new THREE.MeshPhysicalMaterial({
      color: '#C8CFD8',
      metalness: 0.95,
      roughness: 0.18
    });
    const darkAnodized = new THREE.MeshStandardMaterial({
      color: '#191B1E',
      roughness: 0.42,
      metalness: 0.45
    });

    // Restrained horological tool 1: Machined brass & black watchmaker's loupe
    const loupe = new THREE.Group();
    const loupeBody = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.032, 0.036, 32), darkAnodized);
    loupeBody.position.y = 0.018;
    loupeBody.castShadow = true;
    const loupeRing = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.0025, 16, 32), brassMat);
    loupeRing.rotation.x = Math.PI / 2;
    loupeRing.position.y = 0.036;
    loupe.add(loupeBody, loupeRing);
    loupe.position.set(-0.62, 0, 0.38);
    group.add(loupe);

    // Restrained horological tool 2: Precision horological screwdrivers resting neatly
    for (let i = 0; i < 3; i++) {
      const drv = new THREE.Group();
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.12, 16), steelMat);
      handle.rotation.z = Math.PI / 2;
      handle.castShadow = true;
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.012, 16), brassMat);
      cap.rotation.z = Math.PI / 2;
      cap.position.x = -0.064;
      const blade = new THREE.Mesh(new THREE.CylinderGeometry(0.0014, 0.0014, 0.032, 12), steelMat);
      blade.rotation.z = Math.PI / 2;
      blade.position.x = 0.072;
      drv.add(handle, cap, blade);
      drv.position.set(0.58 + i * 0.015, 0.005, 0.30 + i * 0.026);
      drv.rotation.y = -0.32;
      group.add(drv);
    }

    // Restrained horological tool 3: Fine brass tweezers
    const tweezers = new THREE.Group();
    const legGeo = new THREE.BoxGeometry(0.145, 0.002, 0.004);
    const leg1 = new THREE.Mesh(legGeo, steelMat);
    leg1.rotation.y = 0.032;
    leg1.position.z = -0.003;
    const leg2 = new THREE.Mesh(legGeo, steelMat);
    leg2.rotation.y = -0.032;
    leg2.position.z = 0.003;
    tweezers.add(leg1, leg2);
    tweezers.position.set(-0.56, 0.003, 0.24);
    tweezers.rotation.y = 0.48;
    group.add(tweezers);

    return group;
  }

  /**
   * Builds a procedural HDR-like studio reflection box for PMREMGenerator per exhibition theme,
   * creating crisp metallic softbox reflections across champagne brass, blued steel, and sapphire glass.
   */
  private getOrCreateEnvMap(theme: ExhibitionTheme): THREE.Texture {
    if (this.envTargets[theme]) {
      return this.envTargets[theme]!.texture;
    }

    const envScene = new THREE.Scene();

    if (theme === 'white') {
      envScene.background = new THREE.Color('#ECEAE4');
      // Overhead gallery softbox
      const topPanel = new THREE.Mesh(
        new THREE.PlaneGeometry(14, 14),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.38, 2.32), side: THREE.DoubleSide })
      );
      topPanel.position.set(0, 8, 0);
      topPanel.rotation.x = Math.PI / 2;
      envScene.add(topPanel);

      // Left & right key/fill vertical reflectors
      const leftPanel = new THREE.Mesh(
        new THREE.PlaneGeometry(8, 9),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 1.95, 2.05), side: THREE.DoubleSide })
      );
      leftPanel.position.set(-9, 3, 2);
      leftPanel.lookAt(0, 1, 0);
      envScene.add(leftPanel);

      const rightPanel = new THREE.Mesh(
        new THREE.PlaneGeometry(8, 9),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(2.15, 2.02, 1.85), side: THREE.DoubleSide })
      );
      rightPanel.position.set(9, 4, 4);
      rightPanel.lookAt(0, 1, 0);
      envScene.add(rightPanel);

      // Dark contrast cards for crisp dark edges on polished brass & steel
      const darkCard = new THREE.Mesh(
        new THREE.PlaneGeometry(6, 10),
        new THREE.MeshBasicMaterial({ color: '#1A1D22', side: THREE.DoubleSide })
      );
      darkCard.position.set(-6, 2, -7);
      darkCard.lookAt(0, 1, 0);
      envScene.add(darkCard);
    } else if (theme === 'midnight') {
      envScene.background = new THREE.Color('#060A14');
      // Warm champagne specular strips for metallic highlights
      const warmRim = new THREE.Mesh(
        new THREE.PlaneGeometry(10, 4),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(3.0, 2.35, 1.55), side: THREE.DoubleSide })
      );
      warmRim.position.set(7, 5, 5);
      warmRim.lookAt(0, 1, 0);
      envScene.add(warmRim);

      // Deep observatory cool-blue zenith rim
      const blueRim = new THREE.Mesh(
        new THREE.PlaneGeometry(12, 5),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(0.55, 1.15, 2.4), side: THREE.DoubleSide })
      );
      blueRim.position.set(-7, 6, -5);
      blueRim.lookAt(0, 1, 0);
      envScene.add(blueRim);
    } else {
      // Watchmaker's Atelier: warm sunlit north window + amber wood bounce
      envScene.background = new THREE.Color('#1B1510');
      const windowLight = new THREE.Mesh(
        new THREE.PlaneGeometry(9, 9),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(2.8, 2.65, 2.4), side: THREE.DoubleSide })
      );
      windowLight.position.set(-8, 5, 4);
      windowLight.lookAt(0, 1, 0);
      envScene.add(windowLight);

      const warmLamp = new THREE.Mesh(
        new THREE.PlaneGeometry(5, 5),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.85, 1.15), side: THREE.DoubleSide })
      );
      warmLamp.position.set(7, 4, 3);
      warmLamp.lookAt(0, 1, 0);
      envScene.add(warmLamp);
    }

    const rt = this.pmrem.fromScene(envScene, 0.035);
    this.envTargets[theme] = rt;
    return rt.texture;
  }

  public getTheme(): ExhibitionTheme {
    return this.currentTheme;
  }

  public setTheme(theme: ExhibitionTheme, astronomyBlend = 0): void {
    this.currentTheme = theme;
    document.body.dataset.theme = theme;

    const envMap = this.getOrCreateEnvMap(theme);
    this.scene.environment = envMap;

    const showStars = theme === 'midnight' || astronomyBlend > 0.35;
    this.museumFloor.visible = theme === 'white' && astronomyBlend < 0.7;
    this.observatoryFloor.visible = theme === 'midnight' && astronomyBlend < 0.7;
    this.atelierGroup.visible = theme === 'atelier' && astronomyBlend < 0.7;
    this.observatoryStars.visible = showStars;

    if (astronomyBlend > 0.5) {
      this.scene.background = new THREE.Color('#070B14');
      this.scene.fog = new THREE.FogExp2('#070B14', 0.045);
      this.hemiLight.intensity = 0.65;
      this.keyLight.intensity = 1.8;
      this.fillLight.intensity = 0.6;
      this.rimLight.intensity = 1.4;
      this.renderer.toneMappingExposure = 1.08;
      return;
    }

    if (theme === 'white') {
      this.scene.background = new THREE.Color('#F5F4F0');
      this.scene.fog = new THREE.Fog('#F5F4F0', 5.5, 14.5);
      this.hemiLight.color.set('#FFFFFF');
      this.hemiLight.groundColor.set('#DDD8CE');
      this.hemiLight.intensity = 0.95;
      this.keyLight.color.set('#FFFDF7');
      this.keyLight.intensity = 2.3;
      this.keyLight.position.set(1.8, 3.4, 2.5);
      this.fillLight.color.set('#E2EAF6');
      this.fillLight.intensity = 1.05;
      this.rimLight.color.set('#FFF2DC');
      this.rimLight.intensity = 1.1;
      this.accentLight.intensity = 0.45;
      this.renderer.toneMappingExposure = 1.04;
    } else if (theme === 'midnight') {
      this.scene.background = new THREE.Color('#080C16');
      this.scene.fog = new THREE.FogExp2('#080C16', 0.075);
      this.hemiLight.color.set('#3A5A8C');
      this.hemiLight.groundColor.set('#080B12');
      this.hemiLight.intensity = 0.65;
      this.keyLight.color.set('#FFE6C4');
      this.keyLight.intensity = 2.55;
      this.keyLight.position.set(2.2, 2.9, 2.1);
      this.fillLight.color.set('#4D79B8');
      this.fillLight.intensity = 1.2;
      this.rimLight.color.set('#E6B873');
      this.rimLight.intensity = 1.8;
      this.accentLight.intensity = 1.1;
      this.renderer.toneMappingExposure = 1.12;
    } else {
      // Atelier
      this.scene.background = new THREE.Color('#1B1612');
      this.scene.fog = new THREE.Fog('#1B1612', 4.5, 12.0);
      this.hemiLight.color.set('#F5E6D0');
      this.hemiLight.groundColor.set('#2A1C12');
      this.hemiLight.intensity = 0.78;
      this.keyLight.color.set('#FFF0D4');
      this.keyLight.intensity = 2.65;
      this.keyLight.position.set(-2.2, 2.8, 2.2);
      this.fillLight.color.set('#C9D6E8');
      this.fillLight.intensity = 0.75;
      this.rimLight.color.set('#F0BE7A');
      this.rimLight.intensity = 1.35;
      this.accentLight.intensity = 0.9;
      this.renderer.toneMappingExposure = 1.06;
    }
  }

  public setShadowQuality(size: number, enabled: boolean): void {
    this.keyLight.castShadow = enabled;
    if (enabled && this.keyLight.shadow.mapSize.x !== size) {
      this.keyLight.shadow.mapSize.set(size, size);
      this.keyLight.shadow.map?.dispose();
      this.keyLight.shadow.map = null;
    }
  }

  public dispose(): void {
    Object.values(this.envTargets).forEach((rt) => rt?.dispose());
    this.pmrem.dispose();
  }
}
