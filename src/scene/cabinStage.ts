import * as THREE from 'three';
import { createGlowSpriteTexture, createStoneTexture, createWoodTextures } from './textures';

/**
 * Act 2 Cozy Cabin Interior Shell:
 * - Warm cedar timber walls & planked floor + ceiling rafters
 * - Left-side stone fireplace with layered 3D animated flames, embers, glowing mantel candles & flickering hearth light
 * - Twilight snowy pine window on the back wall
 * - Continuous walnut credenza console unifying the turntable and vinyl record organizer
 */
export class CabinStage {
  public readonly root = new THREE.Group();

  private readonly hearthLight: THREE.PointLight;
  private readonly lampLight: THREE.PointLight;
  private readonly organizerFillLight: THREE.PointLight;
  private readonly flameUniforms: { uTime: { value: number } };
  private readonly flameMeshes: THREE.Mesh[] = [];
  private readonly hearthGlowSprite: THREE.Sprite;
  private readonly emberPoints: THREE.Points;
  private readonly emberData: Array<{ x: number; y: number; z: number; speed: number; phase: number }>;
  private readonly snowPoints: THREE.Points;
  private readonly snowPositions: Float32Array;
  private readonly dustPoints: THREE.Points;
  private readonly dustBase: Float32Array;
  private readonly candleFlames: THREE.Mesh[] = [];

  constructor() {
    this.root.name = 'CabinStage';

    const cedarWall = createWoodTextures('#5b3822', '#2f190d', 7, 11);
    cedarWall.map.repeat.set(3, 2);
    cedarWall.roughnessMap.repeat.set(3, 2);

    const floorWood = createWoodTextures('#462917', '#241209', 8, 29);
    floorWood.map.repeat.set(4, 4);
    floorWood.roughnessMap.repeat.set(4, 4);

    const walnutWood = createWoodTextures('#3b2214', '#1d0f08', 4, 53);
    walnutWood.map.repeat.set(2, 1);
    walnutWood.roughnessMap.repeat.set(2, 1);

    const stoneTex = createStoneTexture();
    stoneTex.repeat.set(1.6, 2.2);

    const glowTex = createGlowSpriteTexture('#ffb964', 'rgba(255,110,20,0)');
    const softGoldGlow = createGlowSpriteTexture('#ffe6a6', 'rgba(255,200,100,0)');

    const wallMat = new THREE.MeshStandardMaterial({
      map: cedarWall.map,
      roughnessMap: cedarWall.roughnessMap,
      roughness: 0.85,
      metalness: 0.02,
    });

    const floorMat = new THREE.MeshStandardMaterial({
      map: floorWood.map,
      roughnessMap: floorWood.roughnessMap,
      roughness: 0.72,
      metalness: 0.04,
    });

    const walnutMat = new THREE.MeshStandardMaterial({
      map: walnutWood.map,
      roughnessMap: walnutWood.roughnessMap,
      roughness: 0.52,
      metalness: 0.08,
    });

    const darkTimberMat = new THREE.MeshStandardMaterial({
      color: '#29170d',
      roughness: 0.82,
      metalness: 0.04,
    });

    const stoneMat = new THREE.MeshStandardMaterial({
      map: stoneTex,
      roughness: 0.92,
      metalness: 0.02,
    });

    const brassMat = new THREE.MeshPhysicalMaterial({
      color: '#dfb35c',
      metalness: 0.95,
      roughness: 0.28,
      clearcoat: 0.2,
    });

    // ================= ROOM SHELL (y = -0.82 is floor, y = 0 is tabletop surface) =================
    const floorY = -0.82;

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 12), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0.8, floorY, -0.5);
    floor.receiveShadow = true;
    this.root.add(floor);

    // Cozy braided woven cabin rug on floor
    const rugGeo = new THREE.CircleGeometry(2.6, 40);
    const rugMat = new THREE.MeshStandardMaterial({
      color: '#5c2a22',
      roughness: 0.96,
      metalness: 0,
    });
    const rug = new THREE.Mesh(rugGeo, rugMat);
    rug.rotation.x = -Math.PI / 2;
    rug.scale.set(1.25, 0.82, 1);
    rug.position.set(0.5, floorY + 0.008, -0.2);
    this.root.add(rug);

    // Back wall (behind turntable & window)
    const backWall = new THREE.Mesh(new THREE.PlaneGeometry(14, 6.2), wallMat);
    backWall.position.set(1.0, 2.2, -3.15);
    this.root.add(backWall);

    // Left wall (angled gently inward with fireplace)
    const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(10, 6.2), wallMat);
    leftWall.position.set(-3.75, 2.2, 0.5);
    leftWall.rotation.y = Math.PI / 2;
    this.root.add(leftWall);

    // Right wall (behind the vintage TV & VHS corner)
    const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(10, 6.2), wallMat);
    rightWall.position.set(4.55, 2.2, 0.5);
    rightWall.rotation.y = -Math.PI / 2;
    this.root.add(rightWall);

    // Ceiling & exposed warm timber rafters
    const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(14, 11), darkTimberMat);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(0.8, 3.65, -0.5);
    this.root.add(ceiling);

    for (let i = -2; i <= 3; i++) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 9.5), darkTimberMat);
      beam.position.set(i * 1.55, 3.48, -0.5);
      this.root.add(beam);
    }

    // Horizontal decorative wainscot / trim rail along back & right wall
    const trimBack = new THREE.Mesh(new THREE.BoxGeometry(12, 0.1, 0.08), darkTimberMat);
    trimBack.position.set(0.8, 0.25, -3.1);
    this.root.add(trimBack);

    const trimRight = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 9.5), darkTimberMat);
    trimRight.position.set(4.5, 0.25, 0.4);
    this.root.add(trimRight);

    // ================= TWILIGHT SNOWY CABIN WINDOW (upper center-right back wall) =================
    const winGroup = new THREE.Group();
    winGroup.position.set(0.55, 1.48, -3.11);
    this.root.add(winGroup);

    // Deep starry twilight sky gradient inside window recess
    const skyCv = document.createElement('canvas');
    skyCv.width = 256;
    skyCv.height = 256;
    const sCtx = skyCv.getContext('2d')!;
    const skyGrad = sCtx.createLinearGradient(0, 0, 0, 256);
    skyGrad.addColorStop(0, '#0a1021');
    skyGrad.addColorStop(0.58, '#17223a');
    skyGrad.addColorStop(1, '#292738');
    sCtx.fillStyle = skyGrad;
    sCtx.fillRect(0, 0, 256, 256);
    // Faint moon & stars
    sCtx.fillStyle = 'rgba(246, 232, 198, 0.85)';
    sCtx.beginPath();
    sCtx.arc(190, 56, 15, 0, Math.PI * 2);
    sCtx.fill();
    for (let i = 0; i < 30; i++) {
      sCtx.fillStyle = `rgba(255,245,220,${0.3 + (i % 4) * 0.15})`;
      sCtx.fillRect((i * 53) % 248, (i * 37) % 150, 2, 2);
    }
    // Soft misty horizon glow & tiered evergreen pine silhouettes outside
    const mist = sCtx.createLinearGradient(0, 150, 0, 256);
    mist.addColorStop(0, 'rgba(62, 74, 112, 0)');
    mist.addColorStop(1, 'rgba(92, 108, 148, 0.35)');
    sCtx.fillStyle = mist;
    sCtx.fillRect(0, 150, 256, 106);

    const drawPine = (tx: number, baseH: number, col: string) => {
      sCtx.fillStyle = col;
      for (let tier = 0; tier < 4; tier++) {
        const ty = 256 - baseH + tier * (baseH * 0.2);
        const tw = 10 + tier * 8.5;
        const th = baseH * 0.36;
        sCtx.beginPath();
        sCtx.moveTo(tx, ty);
        sCtx.lineTo(tx - tw, ty + th);
        sCtx.lineTo(tx + tw, ty + th);
        sCtx.closePath();
        sCtx.fill();
      }
    };
    for (let t = 0; t < 6; t++) {
      drawPine(22 + t * 44, 78 + (t % 3) * 18, '#101829');
    }
    for (let t = 0; t < 7; t++) {
      drawPine(10 + t * 40, 62 + ((t + 1) % 3) * 14, '#080d16');
    }
    const skyTex = new THREE.CanvasTexture(skyCv);
    skyTex.colorSpace = THREE.SRGBColorSpace;

    const winSky = new THREE.Mesh(
      new THREE.PlaneGeometry(2.1, 1.55),
      new THREE.MeshBasicMaterial({ map: skyTex })
    );
    winSky.position.z = -0.02;
    winGroup.add(winSky);

    // Gently falling snow particles right in front of the dark pine sky
    const snowCount = 55;
    this.snowPositions = new Float32Array(snowCount * 3);
    for (let i = 0; i < snowCount; i++) {
      this.snowPositions[i * 3] = (Math.random() - 0.5) * 1.95;
      this.snowPositions[i * 3 + 1] = (Math.random() - 0.5) * 1.45;
      this.snowPositions[i * 3 + 2] = 0.015;
    }
    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute('position', new THREE.BufferAttribute(this.snowPositions, 3));
    this.snowPoints = new THREE.Points(
      snowGeo,
      new THREE.PointsMaterial({
        color: '#e8effa',
        size: 0.032,
        transparent: true,
        opacity: 0.72,
      })
    );
    winGroup.add(this.snowPoints);

    // Timber window frame & mullions
    const frameThick = 0.09;
    const framePieces: Array<[number, number, number, number, number]> = [
      [2.28, frameThick, 0.12, 0, 0.8],
      [2.28, frameThick + 0.03, 0.16, 0, -0.8], // deep sill
      [frameThick, 1.66, 0.12, -1.1, 0],
      [frameThick, 1.66, 0.12, 1.1, 0],
      [0.045, 1.56, 0.06, 0, 0], // center vertical mullion
      [2.14, 0.045, 0.06, 0, 0.08], // cross horizontal mullion
    ];
    for (const [w, h, d, x, y] of framePieces) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), darkTimberMat);
      m.position.set(x, y, 0.05);
      winGroup.add(m);
    }

    // ================= WALNUT VINYL CREDENZA TABLE (front-center) =================
    const credenza = new THREE.Group();
    credenza.position.set(0.22, 0, -1.52);
    this.root.add(credenza);

    const tableTop = new THREE.Mesh(new THREE.BoxGeometry(3.15, 0.09, 1.25), walnutMat);
    tableTop.position.set(0, -0.045, 0);
    tableTop.receiveShadow = true;
    credenza.add(tableTop);

    // Lower cabinet body & tapered mid-century legs
    const cabinetBody = new THREE.Mesh(new THREE.BoxGeometry(2.96, 0.44, 1.12), walnutMat);
    cabinetBody.position.set(0, -0.31, 0);
    credenza.add(cabinetBody);

    // Brass cabinet pulls
    for (const px of [-0.65, 0.65]) {
      const pull = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.24, 12), brassMat);
      pull.rotation.z = Math.PI / 2;
      pull.position.set(px, -0.28, 0.58);
      credenza.add(pull);
    }

    for (const lx of [-1.32, 1.32]) {
      for (const lz of [-0.44, 0.44]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.022, 0.34, 12), darkTimberMat);
        leg.position.set(lx, -0.66, lz);
        credenza.add(leg);
      }
    }

    // Warm Brass Reading Lamp on back-left corner of credenza
    const lampGroup = new THREE.Group();
    lampGroup.position.set(-1.26, 0, -0.36);
    credenza.add(lampGroup);

    const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.05, 24), brassMat);
    lampBase.position.y = 0.025;
    lampGroup.add(lampBase);

    const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.54, 16), brassMat);
    lampStem.position.y = 0.3;
    lampGroup.add(lampStem);

    const lampShade = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.22, 0.24, 28, 1, true),
      new THREE.MeshStandardMaterial({
        color: '#e8c488',
        emissive: '#ffaa4a',
        emissiveIntensity: 0.72,
        roughness: 0.75,
        side: THREE.DoubleSide,
      })
    );
    lampShade.position.y = 0.56;
    lampGroup.add(lampShade);

    const lampGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: softGoldGlow,
        color: '#ffce7a',
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    lampGlow.position.set(0, 0.54, 0);
    lampGlow.scale.set(0.95, 0.95, 1);
    lampGroup.add(lampGlow);

    // ================= COZY STONE FIREPLACE (left side, clearly visible in first-person view!) =================
    const hearth = new THREE.Group();
    hearth.position.set(-2.45, floorY, -1.65);
    hearth.rotation.y = 0.58; // Angled warmly toward viewer & turntable
    this.root.add(hearth);

    // Raised stone hearth slab
    const hearthSlab = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.16, 1.15), stoneMat);
    hearthSlab.position.set(0, 0.08, 0.12);
    hearth.add(hearthSlab);

    // Left & right stone pillars + chimney breast above
    const pillarL = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.48, 0.86), stoneMat);
    pillarL.position.set(-0.74, 0.88, -0.02);
    hearth.add(pillarL);

    const pillarR = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.48, 0.86), stoneMat);
    pillarR.position.set(0.74, 0.88, -0.02);
    hearth.add(pillarR);

    const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.38, 0.86), stoneMat);
    lintel.position.set(0, 1.54, -0.02);
    hearth.add(lintel);

    const chimney = new THREE.Mesh(new THREE.BoxGeometry(1.64, 2.55, 0.78), stoneMat);
    chimney.position.set(0, 2.95, -0.06);
    hearth.add(chimney);

    // Dark soot firebox recess
    const fireboxBack = new THREE.Mesh(
      new THREE.BoxGeometry(1.06, 1.2, 0.12),
      new THREE.MeshStandardMaterial({ color: '#140c08', roughness: 0.96 })
    );
    fireboxBack.position.set(0, 0.76, -0.38);
    hearth.add(fireboxBack);

    // Heavy carved timber mantel beam
    const mantel = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.15, 0.52), walnutMat);
    mantel.position.set(0, 1.76, 0.22);
    hearth.add(mantel);

    // Mantel wax candles with softly flickering flames
    const candleMat = new THREE.MeshStandardMaterial({
      color: '#f2e4cc',
      roughness: 0.65,
      emissive: '#ff9d40',
      emissiveIntensity: 0.12,
    });
    const flameTipMat = new THREE.MeshBasicMaterial({ color: '#ffdf8c' });
    const candleSpecs: Array<[number, number, number]> = [
      [-0.68, 0.24, 0.04],
      [-0.5, 0.17, 0.036],
      [0.64, 0.21, 0.038],
    ];
    for (const [cx, ch, cr] of candleSpecs) {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(cr, cr * 1.05, ch, 14), candleMat);
      c.position.set(cx, 1.835 + ch / 2, 0.24);
      hearth.add(c);

      const fl = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.065, 10), flameTipMat);
      fl.position.set(cx, 1.835 + ch + 0.036, 0.24);
      hearth.add(fl);
      this.candleFlames.push(fl);

      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: softGoldGlow,
          color: '#ffbe66',
          transparent: true,
          opacity: 0.42,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      halo.position.set(cx, 1.835 + ch + 0.04, 0.24);
      halo.scale.set(0.28, 0.28, 1);
      hearth.add(halo);
    }

    // Small brass framed photo on mantel
    const mantelFrame = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.32, 0.025), brassMat);
    mantelFrame.position.set(0.14, 1.99, 0.2);
    mantelFrame.rotation.y = -0.18;
    mantelFrame.rotation.x = -0.12;
    hearth.add(mantelFrame);

    // Firewood logs & glowing embers bed inside firebox
    const logMat = new THREE.MeshStandardMaterial({
      color: '#2e1a10',
      roughness: 0.94,
      emissive: '#6e2107',
      emissiveIntensity: 0.45,
    });
    const log1 = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.72, 12), logMat);
    log1.rotation.z = Math.PI / 2 - 0.14;
    log1.rotation.y = 0.22;
    log1.position.set(-0.04, 0.28, -0.02);
    hearth.add(log1);

    const log2 = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.088, 0.66, 12), logMat);
    log2.rotation.z = Math.PI / 2 + 0.2;
    log2.rotation.y = -0.26;
    log2.position.set(0.06, 0.34, 0.05);
    hearth.add(log2);

    const ashBed = new THREE.Mesh(
      new THREE.BoxGeometry(0.96, 0.08, 0.56),
      new THREE.MeshStandardMaterial({ color: '#1b120e', roughness: 0.98 })
    );
    ashBed.position.set(0, 0.19, 0.0);
    hearth.add(ashBed);

    // Sculpted glowing ember coals tucked beneath the charred logs
    const coalGeo = new THREE.DodecahedronGeometry(0.068, 0);
    for (let c = 0; c < 11; c++) {
      const coalMat = new THREE.MeshStandardMaterial({
        color: '#2b1208',
        emissive: c % 2 === 0 ? '#ff5514' : '#ff8c24',
        emissiveIntensity: 1.2 + (c % 3) * 0.45,
        roughness: 0.9,
      });
      const coal = new THREE.Mesh(coalGeo, coalMat);
      coal.position.set(-0.32 + c * 0.064, 0.225 + (c % 2) * 0.02, -0.06 + ((c * 3) % 5) * 0.04);
      coal.scale.set(1.2, 0.65, 1.0);
      hearth.add(coal);
    }

    // Layered GLSL procedural animated 3D flames (smooth, organic, zero video overhead!)
    this.flameUniforms = { uTime: { value: 0 } };
    const flameMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: this.flameUniforms,
      vertexShader: /* glsl */ `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec3 p = position;
          float sway = sin(uTime * 5.2 + p.y * 6.5 + p.x * 4.0) * 0.065 * uv.y;
          float flutter = cos(uTime * 8.4 + p.y * 9.0) * 0.03 * uv.y;
          p.x += sway + flutter;
          p.z += cos(uTime * 4.5 + p.y * 5.5) * 0.04 * uv.y;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          vec2 uv = vUv;
          float xDist = abs(uv.x - 0.5) * 2.0;
          float tongue = sin(uv.y * 9.0 - uTime * 7.5) * 0.14 * uv.y;
          float width = mix(0.85, 0.05, pow(uv.y, 0.85)) + tongue;
          float shape = smoothstep(width, width * 0.22, xDist) * smoothstep(0.0, 0.16, uv.y) * smoothstep(1.0, 0.35, uv.y);

          vec3 core = vec3(1.0, 0.94, 0.68);
          vec3 mid = vec3(1.0, 0.52, 0.14);
          vec3 tip = vec3(0.76, 0.18, 0.04);
          vec3 col = mix(core, mid, smoothstep(0.05, 0.55, uv.y));
          col = mix(col, tip, smoothstep(0.45, 0.95, uv.y));

          gl_FragColor = vec4(col, shape * 0.92);
        }
      `,
    });

    const flameConfigs: Array<[number, number, number, number, number, number]> = [
      [0.0, 0.54, 0.04, 0.62, 0.78, 0],
      [-0.18, 0.48, 0.08, 0.42, 0.56, 0.55],
      [0.19, 0.49, 0.06, 0.44, 0.62, -0.52],
      [0.02, 0.52, 0.02, 0.52, 0.68, Math.PI / 2],
    ];
    for (const [fx, fy, fz, fw, fh, ry] of flameConfigs) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(fw, fh, 8, 12), flameMat);
      m.position.set(fx, fy, fz);
      m.rotation.y = ry;
      hearth.add(m);
      this.flameMeshes.push(m);
    }

    // Soft glowing radial hearth aura inside firebox
    this.hearthGlowSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: '#ff8f3a',
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.hearthGlowSprite.position.set(0, 0.56, 0.16);
    this.hearthGlowSprite.scale.set(1.55, 1.35, 1);
    hearth.add(this.hearthGlowSprite);

    // Rising glowing fireplace ember sparks
    const emberCount = 28;
    this.emberData = [];
    const emberPos = new Float32Array(emberCount * 3);
    for (let i = 0; i < emberCount; i++) {
      const d = {
        x: (Math.random() - 0.5) * 0.6,
        y: 0.25 + Math.random() * 0.95,
        z: (Math.random() - 0.5) * 0.3,
        speed: 0.28 + Math.random() * 0.45,
        phase: Math.random() * Math.PI * 2,
      };
      this.emberData.push(d);
      emberPos[i * 3] = d.x;
      emberPos[i * 3 + 1] = d.y;
      emberPos[i * 3 + 2] = d.z;
    }
    const emberGeo = new THREE.BufferGeometry();
    emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
    this.emberPoints = new THREE.Points(
      emberGeo,
      new THREE.PointsMaterial({
        map: glowTex,
        color: '#ffb45c',
        size: 0.065,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    hearth.add(this.emberPoints);

    // ================= WARM CABIN LIGHTING (budgeted: 3 physical lights + warm ambient) =================
    const cabinAmbient = new THREE.HemisphereLight('#ffdcb0', '#1c100a', 0.62);
    this.root.add(cabinAmbient);

    // 1. Dancing fireplace warm point light
    this.hearthLight = new THREE.PointLight('#ff8234', 12.5, 9.5, 1.75);
    this.hearthLight.position.set(-1.95, 0.05, -1.22);
    this.root.add(this.hearthLight);

    // 2. Overhead/table warm brass lamp light illuminating turntable
    this.lampLight = new THREE.PointLight('#ffdca4', 8.2, 7.5, 1.6);
    this.lampLight.position.set(-0.72, 1.15, -1.25);
    this.root.add(this.lampLight);

    // 3. Soft warm fill illuminating the vinyl record organizer spines on the right
    this.organizerFillLight = new THREE.PointLight('#ffe0ae', 6.4, 6.5, 1.5);
    this.organizerFillLight.position.set(1.15, 0.95, -0.55);
    this.root.add(this.organizerFillLight);

    // Floating warm cabin dust motes in firelight
    const dustCount = 95;
    this.dustBase = new Float32Array(dustCount * 3);
    const dustCur = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      const x = -2.4 + Math.random() * 6.2;
      const y = -0.3 + Math.random() * 2.5;
      const z = -2.6 + Math.random() * 3.0;
      this.dustBase[i * 3] = x;
      this.dustBase[i * 3 + 1] = y;
      this.dustBase[i * 3 + 2] = z;
      dustCur[i * 3] = x;
      dustCur[i * 3 + 1] = y;
      dustCur[i * 3 + 2] = z;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustCur, 3));
    this.dustPoints = new THREE.Points(
      dustGeo,
      new THREE.PointsMaterial({
        map: softGoldGlow,
        color: '#ffe0a3',
        size: 0.055,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.root.add(this.dustPoints);
  }

  public update(dt: number, elapsed: number, reducedMotion: boolean): void {
    const safeDt = Math.min(dt, 0.05);
    if (reducedMotion) return;

    // 1. Animate fireplace shader & natural flickering hearth light
    this.flameUniforms.uTime.value = elapsed;
    const flicker =
      Math.sin(elapsed * 7.3) * 0.6 +
      Math.sin(elapsed * 13.7) * 0.35 +
      Math.cos(elapsed * 3.1) * 0.45;
    this.hearthLight.intensity = 12.2 + flicker * 1.45;
    this.hearthGlowSprite.material.opacity = 0.58 + flicker * 0.06;

    // 2. Gentle candle flame dance
    this.candleFlames.forEach((fl, i) => {
      fl.scale.y = 0.92 + Math.sin(elapsed * 9.5 + i * 2.1) * 0.14;
      fl.rotation.z = Math.sin(elapsed * 6.2 + i) * 0.09;
    });

    // 3. Rising fireplace embers
    const eAttr = this.emberPoints.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < this.emberData.length; i++) {
      const e = this.emberData[i];
      e.y += e.speed * safeDt;
      if (e.y > 1.28) {
        e.y = 0.24;
        e.x = (Math.random() - 0.5) * 0.56;
      }
      eAttr.setXYZ(i, e.x + Math.sin(elapsed * 3.5 + e.phase) * 0.05, e.y, e.z);
    }
    eAttr.needsUpdate = true;

    // 4. Snow falling softly outside cabin window
    const sAttr = this.snowPoints.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < sAttr.count; i++) {
      let y = sAttr.getY(i) - safeDt * 0.22;
      let x = sAttr.getX(i) + Math.sin(elapsed * 0.8 + i) * safeDt * 0.04;
      if (y < -0.74) {
        y = 0.74;
        x = (Math.random() - 0.5) * 1.92;
      }
      sAttr.setXY(i, x, y);
    }
    sAttr.needsUpdate = true;

    // 5. Warm dust drifting lazily through the cabin light
    const dAttr = this.dustPoints.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < dAttr.count; i++) {
      const bx = this.dustBase[i * 3];
      const by = this.dustBase[i * 3 + 1];
      const bz = this.dustBase[i * 3 + 2];
      dAttr.setXYZ(
        i,
        bx + Math.sin(elapsed * 0.28 + i) * 0.12,
        by + Math.cos(elapsed * 0.22 + i * 1.3) * 0.09,
        bz + Math.sin(elapsed * 0.25 + i * 0.7) * 0.08
      );
    }
    dAttr.needsUpdate = true;
  }
}
