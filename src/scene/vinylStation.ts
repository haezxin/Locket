import * as THREE from 'three';
import gsap from 'gsap';
import { VINYL_RECORDS, type VinylMemory } from '../data/memories';
import {
  createGlowSpriteTexture,
  createMusicSheetRibbonTexture,
  createVinylDiscMaps,
  createVinylSleeveTexture,
  createVinylSpineTexture,
  createWoodTextures,
  getVinylAnisotropyMap,
  VINYL_DISC_STYLES,
} from './textures';

export interface VinylHit {
  type: 'vinyl-sleeve' | 'turntable' | 'tonearm' | 'volume-knob';
  index?: number;
  label: string;
}

// Turntable-local layout (x, z)
const PIVOT = new THREE.Vector2(0.34, -0.22);
const PLATTER = new THREE.Vector2(-0.08, 0.01);
const ARM_LEN = 0.46;
const ARM_REST = -0.05;
const ARM_PLAY = -0.56;
const ARM_MIN = -0.8;
const ARM_MAX = 0.1;
const DISC_R = 0.308;
const RPM_33 = (100 / 3 / 60) * Math.PI * 2;

// Trail / note path
const TRAIL_TURNS = 1.1;
const TRAIL_HEIGHT = 0.42;

function trailPoint(t: number, phase: number, out: THREE.Vector3): THREE.Vector3 {
  const a = t * Math.PI * 2 * TRAIL_TURNS + phase;
  const r = 0.1 + t * 0.22;
  return out.set(PLATTER.x + Math.cos(a) * r, 0.2 + t * TRAIL_HEIGHT, PLATTER.y + Math.sin(a) * r);
}

function createMusicNoteGeometry(beamed: boolean): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  if (!beamed) {
    s.moveTo(-0.052, -0.015);
    s.quadraticCurveTo(-0.055, 0.042, 0.012, 0.044);
    s.lineTo(0.036, 0.032);
    s.lineTo(0.036, 0.245);
    s.lineTo(0.062, 0.245);
    s.quadraticCurveTo(0.148, 0.195, 0.132, 0.112);
    s.quadraticCurveTo(0.114, 0.165, 0.062, 0.186);
    s.lineTo(0.062, -0.008);
    s.quadraticCurveTo(0.046, -0.052, -0.018, -0.046);
    s.quadraticCurveTo(-0.052, -0.04, -0.052, -0.015);
  } else {
    s.moveTo(-0.095, -0.015);
    s.quadraticCurveTo(-0.095, 0.036, -0.035, 0.036);
    s.lineTo(-0.018, 0.025);
    s.lineTo(-0.018, 0.22);
    s.lineTo(0.125, 0.26);
    s.lineTo(0.125, 0.032);
    s.quadraticCurveTo(0.11, -0.015, 0.052, -0.012);
    s.quadraticCurveTo(0.018, -0.008, 0.018, 0.026);
    s.quadraticCurveTo(0.018, 0.068, 0.082, 0.068);
    s.lineTo(0.098, 0.058);
    s.lineTo(0.098, 0.215);
    s.lineTo(0.008, 0.19);
    s.lineTo(0.008, -0.008);
    s.quadraticCurveTo(-0.005, -0.046, -0.06, -0.044);
    s.quadraticCurveTo(-0.095, -0.04, -0.095, -0.015);
  }
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.014,
    bevelEnabled: true,
    bevelSize: 0.004,
    bevelThickness: 0.004,
    bevelSegments: 2,
    curveSegments: 12,
  });
  geo.center();
  return geo;
}

/**
 * Spiral staff ribbon. Its width runs along the radial direction (tilted up a little)
 * so it reads as a flowing sheet of music both from eye level and from directly above.
 */
function createMusicRibbonGeometry(phase: number, width: number, segments = 80): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const p = new THREE.Vector3();

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    trailPoint(t, phase, p);
    const a = t * Math.PI * 2 * TRAIL_TURNS + phase;
    const halfW = width * (0.3 + 0.7 * Math.sin(Math.PI * Math.min(1, t * 1.15)));
    const ox = Math.cos(a) * halfW * 0.85;
    const oz = Math.sin(a) * halfW * 0.85;
    const oy = halfW * 0.45;
    positions.push(p.x - ox, p.y - oy, p.z - oz, p.x + ox, p.y + oy, p.z + oz);
    uvs.push(t * 2.2, 0, t * 2.2, 1);
    if (i < segments) {
      const k = i * 2;
      indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

interface FloatingNote {
  group: THREE.Group;
  mat: THREE.MeshStandardMaterial;
  halo: THREE.Sprite;
  age: number;
  life: number;
  phase: number;
  spin: number;
  active: boolean;
}

interface DiscMaps {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

export class VinylStation {
  public readonly root = new THREE.Group();
  public readonly interactables: THREE.Object3D[] = [];

  private readonly turntable = new THREE.Group();
  private readonly platterGroup = new THREE.Group();
  private readonly tonearmPivot = new THREE.Group();
  private readonly volumeKnobGroup = new THREE.Group();
  private readonly discGroup = new THREE.Group();
  private readonly discTopMat: THREE.MeshPhysicalMaterial;
  private readonly discSideMat: THREE.MeshStandardMaterial;
  private readonly powerLedMat: THREE.MeshBasicMaterial;
  private readonly sleeveGroups: THREE.Group[] = [];
  private readonly sleeveBasePos: THREE.Vector3[] = [];
  private readonly discCache = new Map<number, DiscMaps>();

  private readonly ribbonUniforms: { uTex: { value: THREE.Texture }; uTime: { value: number }; uOpacity: { value: number } };
  private readonly ribbons: THREE.Mesh[] = [];
  private readonly notes: FloatingNote[] = [];
  private readonly tmpVec = new THREE.Vector3();
  private noteAcc = 0;

  private currentIndex: number | null = null;
  private isPlaying = false; // needle down + motor on
  private motorOn = false;
  private isSwapping = false;
  private armDragging = false;
  private dragStartAngle = 0;
  private platterSpeed = 0;
  private hoveredSleeve: number | null = null;
  private swapTl: gsap.core.Timeline | null = null;

  constructor() {
    this.root.name = 'VinylStation';
    this.root.position.set(0.18, 0, -1.48);

    const walnut = createWoodTextures('#4c2a17', '#261309', 3, 73);
    const glowTex = createGlowSpriteTexture('#ffe18e', 'rgba(255,190,65,0)');

    const plinthMat = new THREE.MeshStandardMaterial({ map: walnut.map, roughnessMap: walnut.roughnessMap, roughness: 0.42, metalness: 0.08 });
    const brassMat = new THREE.MeshPhysicalMaterial({ color: '#e5bc64', metalness: 0.96, roughness: 0.22, clearcoat: 0.35 });
    const darkMetalMat = new THREE.MeshStandardMaterial({ color: '#1b1816', metalness: 0.72, roughness: 0.38 });

    // ---------------- Turntable ----------------
    this.turntable.position.set(-0.46, 0, 0.02);
    this.root.add(this.turntable);
    const tt = this.turntable;

    const footGeo = new THREE.CylinderGeometry(0.032, 0.038, 0.035, 16);
    for (const fx of [-0.42, 0.42]) {
      for (const fz of [-0.33, 0.33]) {
        const foot = new THREE.Mesh(footGeo, brassMat);
        foot.position.set(fx, 0.0175, fz);
        tt.add(foot);
      }
    }

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.11, 0.78), plinthMat);
    plinth.position.set(0, 0.085, 0);
    plinth.userData = { hit: { type: 'turntable', label: 'Click to play / pause' } satisfies VinylHit };
    tt.add(plinth);
    this.interactables.push(plinth);

    const topPlate = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.012, 0.72), darkMetalMat);
    topPlate.position.set(0, 0.143, 0);
    tt.add(topPlate);

    this.platterGroup.position.set(PLATTER.x, 0.155, PLATTER.y);
    tt.add(this.platterGroup);

    const platterRim = new THREE.Mesh(new THREE.CylinderGeometry(0.325, 0.334, 0.032, 64), brassMat);
    platterRim.position.y = 0.016;
    this.platterGroup.add(platterRim);

    // Strobe dots on the platter edge — they shimmer as it spins
    const strobe = new THREE.InstancedMesh(new THREE.BoxGeometry(0.012, 0.006, 0.006), darkMetalMat, 72);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      dummy.position.set(Math.cos(a) * 0.335, 0.016, Math.sin(a) * 0.335);
      dummy.rotation.set(0, -a, 0);
      dummy.updateMatrix();
      strobe.setMatrixAt(i, dummy.matrix);
    }
    this.platterGroup.add(strobe);

    const mat = new THREE.Mesh(
      new THREE.CylinderGeometry(0.315, 0.315, 0.008, 64),
      new THREE.MeshStandardMaterial({ color: '#141110', roughness: 0.95 })
    );
    mat.position.y = 0.034;
    this.platterGroup.add(mat);

    const spindle = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.05, 16), brassMat);
    spindle.position.y = 0.06;
    this.platterGroup.add(spindle);

    // Photoreal disc
    this.discTopMat = new THREE.MeshPhysicalMaterial({
      color: '#ffffff',
      roughness: 1,
      metalness: 0,
      anisotropy: 0.8,
      anisotropyMap: getVinylAnisotropyMap(),
      envMapIntensity: 1.35,
      specularIntensity: 1,
    });
    this.discSideMat = new THREE.MeshStandardMaterial({ color: '#0b0b0c', roughness: 0.35 });
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(DISC_R, DISC_R, 0.0055, 112, 1), [
      this.discSideMat,
      this.discTopMat,
      this.discTopMat,
    ]);
    disc.userData = { hit: { type: 'turntable', label: 'Click the record to play / pause' } satisfies VinylHit };
    this.discGroup.add(disc);
    this.interactables.push(disc);
    this.discGroup.position.y = 0.0415;
    this.discGroup.visible = false;
    this.platterGroup.add(this.discGroup);

    // ---------------- Tonearm ----------------
    const armBase = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.075, 0.045, 24), darkMetalMat);
    armBase.position.set(PIVOT.x, 0.165, PIVOT.y);
    tt.add(armBase);

    // Arm rest cradle
    const rest = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.05, 12), darkMetalMat);
    rest.position.set(PIVOT.x - 0.02, 0.175, PIVOT.y + 0.4);
    tt.add(rest);

    this.tonearmPivot.position.set(PIVOT.x, 0.215, PIVOT.y);
    this.tonearmPivot.rotation.y = ARM_REST;
    tt.add(this.tonearmPivot);

    this.tonearmPivot.add(new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.055, 16), brassMat));
    const counterweight = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.065, 18), brassMat);
    counterweight.rotation.x = Math.PI / 2;
    counterweight.position.set(0, 0.006, -0.09);
    this.tonearmPivot.add(counterweight);

    const armTube = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.46, 12), brassMat);
    armTube.rotation.x = Math.PI / 2;
    armTube.position.set(0, 0.006, 0.19);
    this.tonearmPivot.add(armTube);

    const headshell = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.022, 0.082), darkMetalMat);
    headshell.position.set(-0.024, -0.002, 0.44);
    headshell.rotation.y = 0.42;
    this.tonearmPivot.add(headshell);

    const fingerLift = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.004, 0.012), brassMat);
    fingerLift.position.set(0.012, 0.006, 0.47);
    this.tonearmPivot.add(fingerLift);

    const stylus = new THREE.Mesh(new THREE.ConeGeometry(0.007, 0.022, 8), new THREE.MeshBasicMaterial({ color: '#e55c42' }));
    stylus.rotation.x = Math.PI;
    stylus.position.set(-0.036, -0.02, 0.46);
    this.tonearmPivot.add(stylus);

    // Generous invisible grab handle for dragging the stylus
    const armHandle = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.6), new THREE.MeshBasicMaterial({ visible: false }));
    armHandle.position.set(-0.01, 0, 0.24);
    armHandle.userData = { hit: { type: 'tonearm', label: 'Drag the stylus · off the record to pause' } satisfies VinylHit };
    this.tonearmPivot.add(armHandle);
    this.interactables.push(armHandle);

    // Interactive brass volume knob on turntable (syncs with HUD rotary knob)
    this.volumeKnobGroup.position.set(0.36, 0.158, 0.27);
    tt.add(this.volumeKnobGroup);

    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.03, 24), brassMat);
    knob.userData = { hit: { type: 'volume-knob', label: 'Drag up / down · Volume knob' } satisfies VinylHit };
    this.volumeKnobGroup.add(knob);
    this.interactables.push(knob);

    const knobNotch = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.006, 0.016), darkMetalMat);
    knobNotch.position.set(0, 0.016, -0.014);
    this.volumeKnobGroup.add(knobNotch);
    this.setVolumeVisual(0.72);

    this.powerLedMat = new THREE.MeshBasicMaterial({ color: '#5c3b1a' });
    const powerLed = new THREE.Mesh(new THREE.SphereGeometry(0.012, 12, 12), this.powerLedMat);
    powerLed.position.set(-0.39, 0.155, 0.29);
    tt.add(powerLed);

    // ---------------- Compact walnut & brass vinyl organizer (thin sleeves, spines facing user & top) ----------------
    const organizerGroup = new THREE.Group();
    organizerGroup.position.set(0.23, 0, 0.02);
    organizerGroup.rotation.y = -0.06;
    this.root.add(organizerGroup);

    const slotCount = VINYL_RECORDS.length;
    const slotStep = 0.044;
    const rackInnerW = slotCount * slotStep;
    const rackW = rackInnerW + 0.048;
    const rackD = 0.54;
    const baseH = 0.034;

    // Walnut wooden organizer base + low cheek rails + backstop
    const rackBase = new THREE.Mesh(new THREE.BoxGeometry(rackW, baseH, rackD), plinthMat);
    rackBase.position.set(0, baseH / 2, 0);
    organizerGroup.add(rackBase);

    const backstop = new THREE.Mesh(new THREE.BoxGeometry(rackW, 0.14, 0.024), plinthMat);
    backstop.position.set(0, baseH + 0.07, -rackD / 2 + 0.012);
    organizerGroup.add(backstop);

    // Subtle front brass trim bar along the organizer base
    const frontTrim = new THREE.Mesh(new THREE.BoxGeometry(rackW - 0.018, 0.009, 0.01), brassMat);
    frontTrim.position.set(0, baseH * 0.55, rackD / 2 + 0.002);
    organizerGroup.add(frontTrim);

    for (const side of [-1, 1]) {
      const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.21, rackD - 0.04), plinthMat);
      cheek.position.set(side * (rackW / 2 - 0.012), baseH + 0.105, -0.01);
      organizerGroup.add(cheek);
    }

    // Sleek brass divider rods separating each thin vinyl record slot
    const rodFrontGeo = new THREE.CylinderGeometry(0.004, 0.004, 0.14, 10);
    const rodBackGeo = new THREE.CylinderGeometry(0.004, 0.004, 0.3, 10);
    const rodTopGeo = new THREE.CylinderGeometry(0.004, 0.004, 0.44, 10);
    for (let k = 0; k <= slotCount; k++) {
      const rx = -rackInnerW / 2 + k * slotStep;
      const frontPost = new THREE.Mesh(rodFrontGeo, brassMat);
      frontPost.position.set(rx, baseH + 0.07, 0.2);
      organizerGroup.add(frontPost);

      const backPost = new THREE.Mesh(rodBackGeo, brassMat);
      backPost.position.set(rx, baseH + 0.15, -0.2);
      organizerGroup.add(backPost);

      const topBar = new THREE.Mesh(rodTopGeo, brassMat);
      topBar.position.set(rx, baseH + 0.22, 0);
      topBar.rotation.x = Math.PI / 2 - 0.38;
      organizerGroup.add(topBar);
    }

    // 6 sleek thin upright vinyl sleeves (0.026 thick) with readable spines on BOTH front (+Z) and top (+Y)
    const sleeveGeo = new THREE.BoxGeometry(0.026, 0.5, 0.48);

    VINYL_RECORDS.forEach((memory, i) => {
      const slotX = -rackInnerW / 2 + (i + 0.5) * slotStep;
      const edgeMat = new THREE.MeshStandardMaterial({ color: memory.sleeveColor, roughness: 0.72 });
      const coverMat = new THREE.MeshStandardMaterial({ map: createVinylSleeveTexture(memory), roughness: 0.56 });
      const spineMat = new THREE.MeshStandardMaterial({ map: createVinylSpineTexture(memory, i), roughness: 0.48 });

      const group = new THREE.Group();
      group.position.set(slotX, baseH + 0.252, 0.01);
      organizerGroup.add(group);

      // BoxGeometry faces: [+X right cover, -X left cover, +Y top spine (for top-down zoom!), -Y bottom, +Z front spine, -Z back]
      const sleeve = new THREE.Mesh(sleeveGeo, [coverMat, coverMat, spineMat, edgeMat, spineMat, edgeMat]);
      sleeve.userData = { hit: { type: 'vinyl-sleeve', index: i, label: `Play 0${i + 1} · ${memory.title}` } satisfies VinylHit };
      group.add(sleeve);
      this.interactables.push(sleeve);
      this.sleeveGroups.push(group);
      this.sleeveBasePos.push(group.position.clone());
    });

    // ---------------- Translucent music-sheet trail ----------------
    this.ribbonUniforms = {
      uTex: { value: createMusicSheetRibbonTexture() },
      uTime: { value: 0 },
      uOpacity: { value: 0 },
    };
    const ribbonMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: this.ribbonUniforms,
      vertexShader: /* glsl */ `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec3 p = position;
          p.y += sin(uv.x * 3.0 - uTime * 0.9) * 0.012;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uTex;
        uniform float uTime;
        uniform float uOpacity;
        varying vec2 vUv;
        void main() {
          vec4 staff = texture2D(uTex, vec2(vUv.x - uTime * 0.12, vUv.y));
          float along = vUv.x / 2.2;
          float fade = smoothstep(0.0, 0.18, along) * smoothstep(1.0, 0.62, along);
          vec3 col = mix(vec3(1.0, 0.8, 0.42), vec3(1.0, 0.95, 0.8), staff.a);
          gl_FragColor = vec4(col, staff.a * fade * uOpacity * 0.6);
        }
      `,
    });
    for (const [phase, width] of [
      [0, 0.06],
      [Math.PI * 0.95, 0.045],
    ] as const) {
      const ribbon = new THREE.Mesh(createMusicRibbonGeometry(phase, width), ribbonMat);
      ribbon.visible = false;
      ribbon.frustumCulled = false;
      tt.add(ribbon);
      this.ribbons.push(ribbon);
    }

    // ---------------- Small, slow golden notes riding the trail ----------------
    const noteGeos = [createMusicNoteGeometry(false), createMusicNoteGeometry(true)];
    for (let i = 0; i < 10; i++) {
      const g = new THREE.Group();
      const noteMat = new THREE.MeshStandardMaterial({
        color: '#ffdf86',
        emissive: '#d9952a',
        emissiveIntensity: 0.8,
        metalness: 0.85,
        roughness: 0.22,
        transparent: true,
      });
      g.add(new THREE.Mesh(noteGeos[i % 2], noteMat));
      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: glowTex, color: '#ffd978', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })
      );
      halo.scale.setScalar(0.2);
      g.add(halo);
      g.visible = false;
      tt.add(g);
      this.notes.push({ group: g, mat: noteMat, halo, age: 0, life: 5, phase: 0, spin: 0, active: false });
    }
  }

  /* ---------------- Public state ---------------- */
  public getCurrentIndex(): number | null {
    return this.currentIndex;
  }

  public getIsPlaying(): boolean {
    return this.isPlaying;
  }

  public isBusy(): boolean {
    return this.isSwapping;
  }

  public setHoverIndex(index: number | null): void {
    this.hoveredSleeve = index;
  }

  public setVolumeVisual(volume: number): void {
    const clamped = Math.max(0, Math.min(1, volume));
    this.volumeKnobGroup.rotation.y = (0.75 - clamped * 1.5) * Math.PI;
  }

  /** World Y of the plane the stylus is dragged along */
  public getArmPlaneY(): number {
    this.tonearmPivot.getWorldPosition(this.tmpVec);
    return this.tmpVec.y;
  }

  /* ---------------- Disc pressing ---------------- */
  private applyDisc(index: number): void {
    let maps = this.discCache.get(index);
    if (!maps) {
      const made = createVinylDiscMaps(VINYL_RECORDS[index], index);
      maps = { map: made.map, roughnessMap: made.roughnessMap };
      this.discCache.set(index, maps);
      // Keep GPU memory in check: hold at most 3 pressings
      while (this.discCache.size > 3) {
        const oldest = this.discCache.keys().next().value as number;
        if (oldest === index) break;
        const old = this.discCache.get(oldest)!;
        old.map.dispose();
        old.roughnessMap.dispose();
        this.discCache.delete(oldest);
      }
    } else {
      // refresh LRU order
      this.discCache.delete(index);
      this.discCache.set(index, maps);
    }
    const style = VINYL_DISC_STYLES[index % VINYL_DISC_STYLES.length];
    this.discTopMat.map = maps.map;
    this.discTopMat.roughnessMap = maps.roughnessMap;
    this.discTopMat.transparent = style.opacity < 1;
    this.discTopMat.opacity = style.opacity;
    this.discTopMat.needsUpdate = true;
    this.discSideMat.color.set(style.edge);
  }

  /* ---------------- Arm helpers ---------------- */
  private stylusOnRecord(angle: number): boolean {
    const sx = PIVOT.x + Math.sin(angle) * ARM_LEN;
    const sz = PIVOT.y + Math.cos(angle) * ARM_LEN;
    const d = Math.hypot(sx - PLATTER.x, sz - PLATTER.y);
    return d < DISC_R - 0.01 && d > DISC_R * 0.36;
  }

  private killArmTweens(): void {
    gsap.killTweensOf(this.tonearmPivot.rotation);
  }

  public parkArm(reducedMotion: boolean): void {
    this.killArmTweens();
    if (reducedMotion) {
      this.tonearmPivot.rotation.set(0, ARM_REST, 0);
      return;
    }
    gsap
      .timeline()
      .to(this.tonearmPivot.rotation, { x: -0.12, duration: 0.16, ease: 'power2.out' })
      .to(this.tonearmPivot.rotation, { y: ARM_REST, duration: 0.5, ease: 'power2.inOut' })
      .to(this.tonearmPivot.rotation, { x: 0, duration: 0.18, ease: 'power2.in' });
  }

  public beginArmDrag(): boolean {
    if (this.isSwapping) return false;
    this.killArmTweens();
    this.armDragging = true;
    this.dragStartAngle = this.tonearmPivot.rotation.y;
    this.isPlaying = false; // needle lifted — motor keeps spinning
    gsap.to(this.tonearmPivot.rotation, { x: -0.12, duration: 0.14, ease: 'power2.out' });
    return true;
  }

  public dragArm(worldPoint: THREE.Vector3): void {
    if (!this.armDragging) return;
    const local = this.turntable.worldToLocal(this.tmpVec.copy(worldPoint));
    const angle = Math.atan2(local.x - PIVOT.x, local.z - PIVOT.y);
    this.tonearmPivot.rotation.y = THREE.MathUtils.clamp(angle, ARM_MIN, ARM_MAX);
  }

  public endArmDrag(): { moved: boolean; onRecord: boolean } {
    this.armDragging = false;
    const angle = this.tonearmPivot.rotation.y;
    return {
      moved: Math.abs(angle - this.dragStartAngle) > 0.05,
      onRecord: this.currentIndex !== null && this.stylusOnRecord(angle),
    };
  }

  /** Lowers the needle right where the user let go of it */
  public dropNeedleHere(reducedMotion: boolean, onLanded: () => void): void {
    if (this.currentIndex === null) return;
    this.killArmTweens();
    this.motorOn = true;
    this.powerLedMat.color.set('#ffbe55');
    const land = () => {
      this.isPlaying = true;
      this.spawnNote(0.1);
      onLanded();
    };
    if (reducedMotion) {
      this.tonearmPivot.rotation.x = 0.02;
      land();
      return;
    }
    gsap.to(this.tonearmPivot.rotation, { x: 0.02, duration: 0.22, ease: 'power2.in', onComplete: land });
  }

  public pause(reducedMotion: boolean): void {
    if (this.isSwapping || this.currentIndex === null) return;
    this.isPlaying = false;
    this.motorOn = false;
    this.powerLedMat.color.set('#6e4520');
    this.parkArm(reducedMotion);
  }

  public resume(reducedMotion: boolean, onLanded: () => void): void {
    if (this.isSwapping || this.currentIndex === null || this.isPlaying) return;
    this.killArmTweens();
    this.motorOn = true;
    this.powerLedMat.color.set('#ffbe55');
    const land = () => {
      this.isPlaying = true;
      this.spawnNote(0.1);
      onLanded();
    };
    if (reducedMotion) {
      this.tonearmPivot.rotation.set(0.02, ARM_PLAY, 0);
      land();
      return;
    }
    gsap
      .timeline({ onComplete: land })
      .to(this.tonearmPivot.rotation, { x: -0.12, duration: 0.14, ease: 'power2.out' })
      .to(this.tonearmPivot.rotation, { y: ARM_PLAY, duration: 0.5, ease: 'power2.inOut' })
      .to(this.tonearmPivot.rotation, { x: 0.02, duration: 0.2, ease: 'power2.in' });
  }

  /**
   * Slides a record out of the stack, seats it on the platter, then sets the needle down.
   */
  public selectVinyl(
    index: number,
    reducedMotion: boolean,
    cb: {
      onSwapStart: (m: VinylMemory) => void;
      onDiscSeated: (m: VinylMemory) => void;
      onNeedleDrop: (m: VinylMemory) => void;
    }
  ): void {
    if (index < 0 || index >= VINYL_RECORDS.length || this.armDragging) return;
    const memory = VINYL_RECORDS[index];
    this.swapTl?.kill();
    this.killArmTweens();
    this.isSwapping = true;
    this.isPlaying = false;
    this.currentIndex = index;
    cb.onSwapStart(memory);
    this.applyDisc(index);
    this.motorOn = true;
    this.powerLedMat.color.set('#ffbe55');

    if (reducedMotion) {
      this.discGroup.visible = true;
      this.discGroup.position.set(0, 0.0415, 0);
      this.discGroup.rotation.set(0, 0, 0);
      this.tonearmPivot.rotation.set(0.02, ARM_PLAY, 0);
      this.isSwapping = false;
      this.isPlaying = true;
      cb.onDiscSeated(memory);
      cb.onNeedleDrop(memory);
      return;
    }

    const slotOffset = (index - (VINYL_RECORDS.length - 1) / 2) * 0.044;
    const tl = gsap.timeline({ onComplete: () => (this.isSwapping = false) });

    tl.to(this.tonearmPivot.rotation, { x: -0.12, duration: 0.16, ease: 'power2.out' })
      .to(this.tonearmPivot.rotation, { y: ARM_REST, duration: 0.32, ease: 'power2.inOut' })
      .to(this.tonearmPivot.rotation, { x: 0, duration: 0.12, ease: 'power2.in' })
      .call(() => {
        this.discGroup.visible = true;
        this.discGroup.position.set(0.69 + slotOffset, 0.38, 0.12);
        this.discGroup.rotation.set(0.18, 0, Math.PI * 0.42);
      })
      .to(this.discGroup.position, { x: 0, y: 0.22, z: 0, duration: 0.6, ease: 'power3.out' })
      .to(this.discGroup.rotation, { x: 0, y: 0, z: 0, duration: 0.55, ease: 'power3.out' }, '<')
      .to(this.discGroup.position, { y: 0.0415, duration: 0.26, ease: 'bounce.out' })
      .call(() => cb.onDiscSeated(memory))
      .to(this.tonearmPivot.rotation, { x: -0.12, duration: 0.14, ease: 'power2.out' })
      .to(this.tonearmPivot.rotation, { y: ARM_PLAY, duration: 0.5, ease: 'power2.inOut' })
      .to(this.tonearmPivot.rotation, { x: 0.02, duration: 0.2, ease: 'power2.in' })
      .call(() => {
        this.isPlaying = true;
        this.spawnNote(0.05);
        this.spawnNote(0.3);
        cb.onNeedleDrop(memory);
      });

    this.swapTl = tl;
  }

  private spawnNote(startProgress = 0): void {
    const n = this.notes.find((x) => !x.active);
    if (!n) return;
    n.active = true;
    n.life = 4.6 + Math.random() * 1.2;
    n.age = startProgress * n.life;
    n.phase = Math.random() * Math.PI * 2;
    n.spin = (Math.random() - 0.5) * 0.6;
    n.group.visible = true;
  }

  /* ---------------- Frame update ---------------- */
  public update(dt: number, elapsed: number, reducedMotion: boolean, camQuat: THREE.Quaternion): void {
    const sdt = Math.min(dt, 0.05);
    this.ribbonUniforms.uTime.value = elapsed;

    // Sleeve hover slide-out & lift (clear from both eye-level and top-down zoom)
    for (let i = 0; i < this.sleeveGroups.length; i++) {
      const g = this.sleeveGroups[i];
      const base = this.sleeveBasePos[i];
      const pull = this.hoveredSleeve === i ? 0.11 : this.currentIndex === i ? 0.045 : 0;
      const lift = this.hoveredSleeve === i ? 0.055 : this.currentIndex === i ? 0.018 : 0;
      const k = Math.min(1, sdt * 10);
      g.position.z += (base.z + pull - g.position.z) * k;
      g.position.y += (base.y + lift - g.position.y) * k;
    }

    // Motor spin-up / spin-down at a true 33⅓ RPM
    const targetSpeed = this.motorOn && !reducedMotion ? RPM_33 : 0;
    this.platterSpeed += (targetSpeed - this.platterSpeed) * Math.min(1, sdt * 1.8);
    if (this.platterSpeed > 0.001) this.platterGroup.rotation.y -= this.platterSpeed * sdt;

    // Trail fades with the needle
    const targetOpacity = this.isPlaying ? 1 : 0;
    const op = this.ribbonUniforms.uOpacity;
    op.value += (targetOpacity - op.value) * Math.min(1, sdt * 1.6);
    const showRibbons = op.value > 0.01;
    for (let i = 0; i < this.ribbons.length; i++) {
      const r = this.ribbons[i];
      r.visible = showRibbons;
      if (showRibbons) r.rotation.y = elapsed * (i === 0 ? -0.12 : -0.09);
    }

    if (this.isPlaying && !reducedMotion) {
      this.noteAcc += sdt;
      if (this.noteAcc > 0.8) {
        this.noteAcc = 0;
        this.spawnNote(0);
      }
    }

    for (const n of this.notes) {
      if (!n.active) continue;
      n.age += sdt;
      const p = n.age / n.life;
      if (p >= 1) {
        n.active = false;
        n.group.visible = false;
        continue;
      }
      trailPoint(p, n.phase - elapsed * 0.1, n.group.position);
      n.group.quaternion.copy(camQuat);
      n.group.rotateZ(Math.sin(elapsed * 1.1 + n.phase) * 0.18 + n.spin);
      const fadeIn = Math.min(1, p * 4);
      const fadeOut = 1 - Math.max(0, (p - 0.6) / 0.4);
      const a = fadeIn * fadeOut;
      n.group.scale.setScalar(0.3 + fadeIn * 0.14);
      n.mat.opacity = a;
      n.halo.material.opacity = a * 0.45;
    }
  }
}
