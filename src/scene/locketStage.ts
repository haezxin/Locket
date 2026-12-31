import * as THREE from 'three';
import gsap from 'gsap';
import { LOCKET_PHOTOS } from '../data/memories';
import {
  createFiligreeTexture,
  createGlowSpriteTexture,
  createGoldMaps,
  createLocketPhotoTexture,
} from './textures';

/**
 * Generates a classic, plump, symmetrical heart shape centered near (0, 0).
 * Width ~ 2.15 * scale, Height ~ 2.05 * scale.
 */
function createHeartShape(scale = 1): THREE.Shape {
  const s = scale;
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.96 * s);
  shape.bezierCurveTo(-0.56 * s, -0.58 * s, -1.16 * s, -0.06 * s, -1.12 * s, 0.52 * s);
  shape.bezierCurveTo(-1.08 * s, 1.02 * s, -0.56 * s, 1.18 * s, -0.18 * s, 0.88 * s);
  shape.bezierCurveTo(-0.07 * s, 0.79 * s, -0.02 * s, 0.68 * s, 0, 0.62 * s);
  shape.bezierCurveTo(0.02 * s, 0.68 * s, 0.07 * s, 0.79 * s, 0.18 * s, 0.88 * s);
  shape.bezierCurveTo(0.56 * s, 1.18 * s, 1.08 * s, 1.02 * s, 1.12 * s, 0.52 * s);
  shape.bezierCurveTo(1.16 * s, -0.06 * s, 0.56 * s, -0.58 * s, 0, -0.96 * s);
  return shape;
}

/** Normalizes ShapeGeometry UVs cleanly into [0, 1] so photos fill the heart frame without cropping errors */
function normalizeHeartUVs(geo: THREE.ShapeGeometry): void {
  geo.computeBoundingBox();
  const bb = geo.boundingBox!;
  const sizeX = bb.max.x - bb.min.x;
  const sizeY = bb.max.y - bb.min.y;
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const u = (pos.getX(i) - bb.min.x) / sizeX;
    const v = (pos.getY(i) - bb.min.y) / sizeY;
    uv.setXY(i, u, v);
  }
  uv.needsUpdate = true;
}

export interface LocketInteractiveHit {
  type: 'locket-body' | 'locket-photo';
  photoSide?: 'left' | 'right';
  label: string;
}

export class LocketStage {
  public readonly root = new THREE.Group();
  public readonly interactables: THREE.Object3D[] = [];

  private readonly assembly = new THREE.Group();
  private readonly pendulumPivot = new THREE.Group();
  private readonly frontLidPivot = new THREE.Group();
  private readonly backHalfGroup = new THREE.Group();

  private readonly leftPhotoMesh: THREE.Mesh;
  private readonly rightPhotoMesh: THREE.Mesh;
  private readonly leftGlowRing: THREE.Mesh;
  private readonly rightGlowRing: THREE.Mesh;
  private readonly ambientHalo: THREE.Sprite;
  private readonly dustPoints: THREE.Points;
  private readonly dustBasePos: Float32Array;
  private readonly dustCurPos: Float32Array;
  private readonly dustPhases: Float32Array;
  private readonly keyLight: THREE.DirectionalLight;
  private readonly warmBackLight: THREE.PointLight;

  private isOpen = false;
  private isTransitioning = false;
  private isDropped = false;
  private hoveredPhoto: 'left' | 'right' | null = null;
  private hoveredLocket = false;

  // Spring physics for magnetic cursor field
  private magX = 0;
  private magY = 0;
  private magZ = 0;
  private magVelX = 0;
  private magVelY = 0;
  private magVelZ = 0;
  private magRotX = 0;
  private magRotY = 0;
  private magRotVelX = 0;
  private magRotVelY = 0;
  private baseCenterX = 0;

  private activeTweens: gsap.core.Tween[] = [];
  private activeTimelines: gsap.core.Timeline[] = [];

  constructor() {
    this.root.name = 'LocketStage';

    const { roughnessMap, bumpMap } = createGoldMaps();
    const filigreeTex = createFiligreeTexture();
    const glowTex = createGlowSpriteTexture('#ffe19c', 'rgba(255,180,70,0)');

    // 18K brushed heirloom gold PBR material — warm luminous sheen from every viewing angle
    const goldMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#f7cf72'),
      emissive: new THREE.Color('#472a06'),
      emissiveIntensity: 0.16,
      metalness: 0.92,
      roughness: 0.25,
      roughnessMap,
      bumpMap,
      bumpScale: 0.008,
      clearcoat: 0.36,
      clearcoatRoughness: 0.16,
      envMapIntensity: 1.65,
    });

    const roseGoldRimMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#fae09a'),
      emissive: new THREE.Color('#4f3108'),
      emissiveIntensity: 0.14,
      metalness: 0.94,
      roughness: 0.18,
      clearcoat: 0.45,
      clearcoatRoughness: 0.1,
      envMapIntensity: 1.8,
    });

    const velvetMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#3b1215'),
      roughness: 0.96,
      metalness: 0.0,
      sheen: 0.9,
      sheenRoughness: 0.45,
      sheenColor: new THREE.Color('#9c4444'),
    });

    // Dedicated stage lighting (warm museum studio lighting)
    this.keyLight = new THREE.DirectionalLight('#fff2d6', 2.8);
    this.keyLight.position.set(-3.5, 5.8, 6.5);
    this.root.add(this.keyLight);

    const frontFillLight = new THREE.DirectionalLight('#ffe4a8', 1.65);
    frontFillLight.position.set(3.2, 1.8, 6.2);
    this.root.add(frontFillLight);

    const rimLight = new THREE.DirectionalLight('#ffd78c', 2.1);
    rimLight.position.set(5, 2.5, -4);
    this.root.add(rimLight);

    this.warmBackLight = new THREE.PointLight('#ffaa4c', 6.5, 10, 2);
    this.warmBackLight.position.set(0, -0.4, -2.2);
    this.root.add(this.warmBackLight);

    // Subtle luminous golden halo behind the locket
    const haloMat = new THREE.SpriteMaterial({
      map: glowTex,
      color: '#ffcf76',
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.ambientHalo = new THREE.Sprite(haloMat);
    this.ambientHalo.scale.set(5.4, 5.4, 1);
    this.ambientHalo.position.set(0, 0.1, -1.2);
    this.root.add(this.ambientHalo);

    // Pendulum hierarchy: root -> assembly (drop + magnetic translate) -> pendulumPivot (chain sway)
    this.root.add(this.assembly);
    this.pendulumPivot.position.set(0, 3.8, 0);
    this.assembly.add(this.pendulumPivot);

    const locketBodyAnchor = new THREE.Group();
    locketBodyAnchor.position.set(0, -3.8, 0);
    this.pendulumPivot.add(locketBodyAnchor);

    // --- Delicate Gold Chain rising from bail up past top of frame ---
    const chainGroup = new THREE.Group();
    const linkGeo = new THREE.TorusGeometry(0.052, 0.015, 10, 20);
    const linkCount = 46;
    const chainInst = new THREE.InstancedMesh(linkGeo, roseGoldRimMat, linkCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < linkCount; i++) {
      dummy.position.set(0, 1.24 + i * 0.072, 0.02);
      dummy.rotation.set(0, i % 2 === 0 ? 0 : Math.PI / 2, 0);
      dummy.scale.set(0.85, 1.28, 0.85);
      dummy.updateMatrix();
      chainInst.setMatrixAt(i, dummy.matrix);
    }
    chainInst.instanceMatrix.needsUpdate = true;
    chainGroup.add(chainInst);

    // Sculpted gold bail ring connecting chain cleanly above heart cleft (never occludes inner photo)
    const bailGeo = new THREE.TorusGeometry(0.155, 0.04, 16, 36);
    const bailMesh = new THREE.Mesh(bailGeo, roseGoldRimMat);
    bailMesh.position.set(0, 1.03, 0.02);
    bailMesh.rotation.y = Math.PI / 2;
    chainGroup.add(bailMesh);

    const collarGeo = new THREE.CylinderGeometry(0.068, 0.088, 0.14, 20);
    const collarMesh = new THREE.Mesh(collarGeo, goldMat);
    collarMesh.position.set(0, 0.85, 0.02);
    chainGroup.add(collarMesh);

    locketBodyAnchor.add(chainGroup);

    // --- Shared Heart Geometries ---
    const outerHeartShape = createHeartShape(1.0);
    const shellExtrudeSettings: THREE.ExtrudeGeometryOptions = {
      depth: 0.08,
      bevelEnabled: true,
      bevelSegments: 6,
      steps: 1,
      bevelSize: 0.095,
      bevelThickness: 0.085,
      curveSegments: 44,
    };
    const shellGeo = new THREE.ExtrudeGeometry(outerHeartShape, shellExtrudeSettings);

    // Inner heart recess velvet & photo geometries
    const innerVelvetShape = createHeartShape(0.88);
    const velvetGeo = new THREE.ShapeGeometry(innerVelvetShape, 36);

    const photoHeartShape = createHeartShape(0.79);
    const photoGeo = new THREE.ShapeGeometry(photoHeartShape, 36);
    normalizeHeartUVs(photoGeo);

    // Raised inner gold picture bezel ring (outer heart with inner hole)
    const bezelShape = createHeartShape(0.86);
    const bezelHole = createHeartShape(0.785);
    bezelShape.holes.push(bezelHole);
    const bezelGeo = new THREE.ExtrudeGeometry(bezelShape, {
      depth: 0.022,
      bevelEnabled: true,
      bevelSize: 0.014,
      bevelThickness: 0.012,
      bevelSegments: 3,
      curveSegments: 36,
    });

    // Hover highlight glow bezel
    const glowBezelShape = createHeartShape(0.845);
    const glowBezelHole = createHeartShape(0.79);
    glowBezelShape.holes.push(glowBezelHole);
    const glowBezelGeo = new THREE.ShapeGeometry(glowBezelShape, 36);

    // ================= BACK HALF (Right photo when opened) =================
    locketBodyAnchor.add(this.backHalfGroup);

    const backShell = new THREE.Mesh(shellGeo, goldMat);
    backShell.position.set(0, 0, -0.175); // Front interior face at z = -0.010
    backShell.userData = {
      hit: { type: 'locket-body', label: 'Click to open gold locket' } satisfies LocketInteractiveHit,
    };
    this.backHalfGroup.add(backShell);
    this.interactables.push(backShell);

    const backVelvet = new THREE.Mesh(velvetGeo, velvetMat);
    backVelvet.position.set(0, 0, -0.006);
    this.backHalfGroup.add(backVelvet);

    const rightBezel = new THREE.Mesh(bezelGeo, roseGoldRimMat);
    rightBezel.position.set(0, 0, 0.002);
    this.backHalfGroup.add(rightBezel);

    const rightPhotoTex = createLocketPhotoTexture(LOCKET_PHOTOS[1], true);
    const rightPhotoMat = new THREE.MeshStandardMaterial({
      map: rightPhotoTex,
      roughness: 0.42,
      metalness: 0.04,
      emissive: new THREE.Color('#2b1808'),
      emissiveIntensity: 0.16,
    });
    this.rightPhotoMesh = new THREE.Mesh(photoGeo, rightPhotoMat);
    this.rightPhotoMesh.position.set(0, 0, 0.008);
    this.rightPhotoMesh.userData = {
      hit: {
        type: 'locket-photo',
        photoSide: 'right',
        label: 'Step inside the photograph',
      } satisfies LocketInteractiveHit,
    };
    this.backHalfGroup.add(this.rightPhotoMesh);
    this.interactables.push(this.rightPhotoMesh);

    const rightGlowMat = new THREE.MeshBasicMaterial({
      color: '#ffe49e',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
    });
    this.rightGlowRing = new THREE.Mesh(glowBezelGeo, rightGlowMat);
    this.rightGlowRing.position.set(0, 0, 0.038);
    this.backHalfGroup.add(this.rightGlowRing);

    // Side clasp bead (right edge)
    const claspMesh = new THREE.Mesh(new THREE.SphereGeometry(0.068, 16, 16), roseGoldRimMat);
    claspMesh.scale.set(0.85, 1.35, 0.85);
    claspMesh.position.set(1.19, 0.25, 0.02);
    this.backHalfGroup.add(claspMesh);

    // Side machined hinge barrel (left edge)
    const hingeX = -1.12;
    const hingeY = 0.28;
    const hingeZ = 0.02;
    const hingeBarrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.056, 0.056, 0.36, 20),
      roseGoldRimMat
    );
    hingeBarrel.position.set(hingeX, hingeY, hingeZ);
    hingeBarrel.rotation.z = 0.28;
    this.backHalfGroup.add(hingeBarrel);

    // ================= FRONT HALF LID (Swings open around left hinge!) =================
    this.frontLidPivot.position.set(hingeX, hingeY, hingeZ);
    locketBodyAnchor.add(this.frontLidPivot);

    const frontContent = new THREE.Group();
    frontContent.position.set(-hingeX, -hingeY, -hingeZ);
    this.frontLidPivot.add(frontContent);

    const frontShell = new THREE.Mesh(shellGeo, goldMat);
    frontShell.position.set(0, 0, 0.135); // Back interior face at z = +0.050, front face at z = +0.300
    frontShell.userData = {
      hit: { type: 'locket-body', label: 'Click to open gold locket' } satisfies LocketInteractiveHit,
    };
    frontContent.add(frontShell);
    this.interactables.push(frontShell);

    // Engraved filigree relief plate on outer front of closed lid
    const filigreePlate = new THREE.Mesh(
      new THREE.PlaneGeometry(1.52, 1.52),
      new THREE.MeshStandardMaterial({
        map: filigreeTex,
        transparent: true,
        opacity: 0.72,
        roughness: 0.28,
        metalness: 0.9,
        depthWrite: false,
      })
    );
    filigreePlate.position.set(0, 0.08, 0.306);
    frontContent.add(filigreePlate);

    // Small sculpted central diamond/champagne gem on front cover
    const gemGeo = new THREE.OctahedronGeometry(0.095, 0);
    const gemMat = new THREE.MeshPhysicalMaterial({
      color: '#fff6df',
      metalness: 0.1,
      roughness: 0.04,
      clearcoat: 1,
      emissive: '#ffcf78',
      emissiveIntensity: 0.32,
    });
    const gemMesh = new THREE.Mesh(gemGeo, gemMat);
    gemMesh.position.set(0, 0.08, 0.322);
    gemMesh.scale.set(0.95, 1.15, 0.52);
    frontContent.add(gemMesh);

    const gemSetting = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.02, 12, 24), roseGoldRimMat);
    gemSetting.position.set(0, 0.08, 0.31);
    frontContent.add(gemSetting);

    // Interior face of front lid (faces -Z when closed -> faces +Z camera when swung open!)
    const frontInterior = new THREE.Group();
    frontInterior.position.set(0, 0, 0.048);
    frontInterior.rotation.y = Math.PI;
    frontContent.add(frontInterior);

    const frontVelvet = new THREE.Mesh(velvetGeo, velvetMat);
    frontVelvet.position.set(0, 0, 0.003);
    frontInterior.add(frontVelvet);

    const leftBezel = new THREE.Mesh(bezelGeo, roseGoldRimMat);
    leftBezel.position.set(0, 0, 0.012);
    frontInterior.add(leftBezel);

    // Left keepsake photograph is a cherished portrait only (entry happens exclusively through the right photograph)
    const leftPhotoTex = createLocketPhotoTexture(LOCKET_PHOTOS[0], false);
    const leftPhotoMat = new THREE.MeshStandardMaterial({
      map: leftPhotoTex,
      roughness: 0.42,
      metalness: 0.04,
      emissive: new THREE.Color('#2b1808'),
      emissiveIntensity: 0.14,
    });
    this.leftPhotoMesh = new THREE.Mesh(photoGeo, leftPhotoMat);
    this.leftPhotoMesh.position.set(0, 0, 0.015);
    frontInterior.add(this.leftPhotoMesh);

    const leftGlowMat = new THREE.MeshBasicMaterial({
      color: '#ffe49e',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
    });
    this.leftGlowRing = new THREE.Mesh(glowBezelGeo, leftGlowMat);
    this.leftGlowRing.position.set(0, 0, 0.05);
    frontInterior.add(this.leftGlowRing);

    // ================= FLOATING MAGNETIC GOLD DUST PARTICLES =================
    const dustCount = 150;
    this.dustBasePos = new Float32Array(dustCount * 3);
    this.dustCurPos = new Float32Array(dustCount * 3);
    this.dustPhases = new Float32Array(dustCount);

    for (let i = 0; i < dustCount; i++) {
      const x = (Math.random() - 0.5) * 9.5;
      const y = (Math.random() - 0.5) * 6.2;
      const z = (Math.random() - 0.5) * 4.5 - 0.8;
      this.dustBasePos[i * 3] = x;
      this.dustBasePos[i * 3 + 1] = y;
      this.dustBasePos[i * 3 + 2] = z;
      this.dustCurPos[i * 3] = x;
      this.dustCurPos[i * 3 + 1] = y;
      this.dustCurPos[i * 3 + 2] = z;
      this.dustPhases[i] = Math.random() * Math.PI * 2;
    }

    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(this.dustCurPos, 3));
    const dustMat = new THREE.PointsMaterial({
      map: glowTex,
      color: '#f5d284',
      size: 0.14,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.dustPoints = new THREE.Points(dustGeo, dustMat);
    this.root.add(this.dustPoints);
  }

  public getIsOpen(): boolean {
    return this.isOpen;
  }

  public getIsTransitioning(): boolean {
    return this.isTransitioning;
  }

  public setHoverState(hit: LocketInteractiveHit | null): void {
    this.hoveredLocket = hit?.type === 'locket-body';
    this.hoveredPhoto = hit?.type === 'locket-photo' ? (hit.photoSide ?? null) : null;
  }

  private clearAnimations(): void {
    this.activeTweens.forEach((t) => t.kill());
    this.activeTimelines.forEach((tl) => tl.kill());
    this.activeTweens = [];
    this.activeTimelines = [];
  }

  /**
   * Dramatic initial drop animation when the user clicks the link / enters the page:
   * Closed gold locket falls from above, catches on its chain with weight, and sways gently.
   */
  public playDropEntrance(reducedMotion: boolean, onCatch?: () => void, onSettled?: () => void): void {
    this.clearAnimations();
    this.isOpen = false;
    this.isTransitioning = false;
    this.isDropped = false;
    this.baseCenterX = 0;

    // Reset spring velocities & lid
    this.magX = this.magY = this.magZ = 0;
    this.magVelX = this.magVelY = this.magVelZ = 0;
    this.magRotX = this.magRotY = this.magRotVelX = this.magRotVelY = 0;

    this.frontLidPivot.rotation.set(0, 0, 0);
    this.assembly.scale.set(1, 1, 1);
    this.assembly.rotation.set(0, 0, 0);
    this.pendulumPivot.rotation.set(0, 0, 0);

    if (reducedMotion) {
      this.assembly.position.set(0, 0.14, 0);
      this.isDropped = true;
      onSettled?.();
      return;
    }

    // Start high above top edge of viewport
    this.assembly.position.set(0, 5.8, -0.35);
    this.assembly.rotation.set(0.18, -0.55, 0.08);
    this.pendulumPivot.rotation.set(0.12, 0, -0.14);

    const tl = gsap.timeline({
      onComplete: () => {
        this.isDropped = true;
        onSettled?.();
      },
    });

    // Gravity fall down to chain catch point
    tl.to(this.assembly.position, {
      y: -0.22,
      z: 0,
      duration: 0.78,
      ease: 'power2.in',
      onComplete: () => onCatch?.(),
    })
      // Taut gold chain spring catch & recoil bounce
      .to(
        this.assembly.position,
        {
          y: 0.16,
          duration: 0.95,
          ease: 'elastic.out(1.05, 0.42)',
        },
        '>'
      )
      // Natural angular turn & settle into hero light
      .to(
        this.assembly.rotation,
        {
          x: 0.03,
          y: 0.12,
          z: 0,
          duration: 1.45,
          ease: 'power3.out',
        },
        0.15
      )
      // Pendulum sway after chain catch
      .to(
        this.pendulumPivot.rotation,
        {
          z: 0.085,
          x: -0.05,
          duration: 0.55,
          ease: 'sine.out',
        },
        0.74
      )
      .to(this.pendulumPivot.rotation, {
        z: -0.038,
        x: 0.02,
        duration: 0.65,
        ease: 'sine.inOut',
      })
      .to(this.pendulumPivot.rotation, {
        z: 0,
        x: 0,
        duration: 0.75,
        ease: 'sine.out',
      });

    this.activeTimelines.push(tl);
  }

  /** Opens the hinged front lid revealing both keepsake photographs & activates magnetic field */
  public openLocket(reducedMotion: boolean, onOpened?: () => void): void {
    if (this.isOpen || this.isTransitioning) return;
    this.clearAnimations();
    this.isTransitioning = true;
    this.isDropped = true;

    const targetOpenAngle = -Math.PI * 0.87;
    const targetCenterX = 1.02; // Centers BOTH open heart halves evenly in the viewport!

    if (reducedMotion) {
      this.frontLidPivot.rotation.y = targetOpenAngle;
      this.baseCenterX = targetCenterX;
      this.assembly.position.set(targetCenterX, 0.16, 0.15);
      this.assembly.rotation.set(0, 0, 0);
      this.isOpen = true;
      this.isTransitioning = false;
      onOpened?.();
      return;
    }

    const tl = gsap.timeline({
      onComplete: () => {
        this.isOpen = true;
        this.isTransitioning = false;
        this.baseCenterX = targetCenterX;
        this.magX = targetCenterX;
        this.magY = 0.16;
        this.magZ = 0.18;
        this.magRotX = 0;
        this.magRotY = 0;
        onOpened?.();
      },
    });

    tl.to(this.frontLidPivot.rotation, {
      y: targetOpenAngle,
      duration: 1.28,
      ease: 'back.out(1.22)',
    })
      .to(
        this.assembly.position,
        {
          x: targetCenterX,
          y: 0.16,
          z: 0.18,
          duration: 1.15,
          ease: 'power3.out',
        },
        0
      )
      .to(
        this.assembly.rotation,
        {
          x: 0,
          y: 0,
          z: 0,
          duration: 1.0,
          ease: 'power3.out',
        },
        0
      )
      .to(
        this.warmBackLight,
        {
          intensity: 11,
          duration: 0.9,
          ease: 'power2.out',
        },
        0.15
      );

    this.activeTimelines.push(tl);
  }

  /**
   * 3D Portal Dive Animation:
   * Clicking either photograph zooms the locket massively toward the viewer,
   * pulling the camera straight through the heart photograph into the cozy cabin.
   */
  public playPortalDive(
    photoSide: 'left' | 'right',
    camera: THREE.PerspectiveCamera,
    reducedMotion: boolean,
    onPortalPeak: () => void,
    onComplete: () => void
  ): void {
    if (this.isTransitioning) return;
    this.clearAnimations();
    this.isTransitioning = true;

    const targetMesh = photoSide === 'left' ? this.leftPhotoMesh : this.rightPhotoMesh;
    const worldTarget = new THREE.Vector3();
    targetMesh.getWorldPosition(worldTarget);

    if (reducedMotion) {
      onPortalPeak();
      this.isTransitioning = false;
      onComplete();
      return;
    }

    const tl = gsap.timeline({
      onComplete: () => {
        this.isTransitioning = false;
        onComplete();
      },
    });

    // Align and rush into the selected heart photograph while locket expands dramatically
    tl.to(this.assembly.rotation, {
      x: 0,
      y: photoSide === 'left' ? -0.18 : 0.08,
      z: 0,
      duration: 0.55,
      ease: 'power2.out',
    })
      .to(
        this.assembly.scale,
        {
          x: 2.35,
          y: 2.35,
          z: 2.35,
          duration: 1.05,
          ease: 'power3.in',
        },
        0.08
      )
      .to(
        camera.position,
        {
          x: worldTarget.x * 0.88,
          y: worldTarget.y * 0.85,
          z: 1.15,
          duration: 1.05,
          ease: 'power3.in',
        },
        0.08
      )
      .to(
        this.ambientHalo.material,
        {
          opacity: 0.95,
          duration: 0.72,
          ease: 'power2.in',
        },
        0.28
      )
      .call(onPortalPeak, undefined, 0.92);

    this.activeTimelines.push(tl);
  }

  /** Reset locket cleanly when returning from the cabin */
  public resetToOpenIdle(): void {
    this.clearAnimations();
    this.isOpen = true;
    this.isTransitioning = false;
    this.isDropped = true;
    this.baseCenterX = 1.02;
    this.assembly.scale.set(1, 1, 1);
    this.assembly.position.set(this.baseCenterX, 0.16, 0.18);
    this.assembly.rotation.set(0, 0, 0);
    this.frontLidPivot.rotation.set(0, -Math.PI * 0.87, 0);
    this.ambientHalo.material.opacity = 0.28;
    this.magX = this.baseCenterX;
    this.magY = 0.16;
    this.magZ = 0.18;
    this.magVelX = this.magVelY = this.magVelZ = 0;
    this.magRotX = this.magRotY = this.magRotVelX = this.magRotVelY = 0;
  }

  /** Per-frame update: idle pendulum life + magnetic cursor field + photo hover halo */
  public update(dt: number, elapsed: number, pointer: THREE.Vector2, reducedMotion: boolean): void {
    const safeDt = Math.min(dt, 0.05);

    // Subtle idle life when closed & settled ("nothing is ever frozen")
    if (this.isDropped && !this.isOpen && !this.isTransitioning && !reducedMotion) {
      const hoverBoost = this.hoveredLocket ? 1.55 : 1.0;
      const targetRotY = Math.sin(elapsed * 0.75) * 0.22 + pointer.x * 0.24 * hoverBoost;
      const targetRotX = Math.cos(elapsed * 0.55) * 0.05 - pointer.y * 0.14;
      this.assembly.rotation.y += (targetRotY - this.assembly.rotation.y) * Math.min(1, safeDt * 4.5);
      this.assembly.rotation.x += (targetRotX - this.assembly.rotation.x) * Math.min(1, safeDt * 4.5);
      this.assembly.position.y = 0.16 + Math.sin(elapsed * 1.45) * 0.045;
      this.pendulumPivot.rotation.z = Math.sin(elapsed * 0.9) * 0.018;
    }

    // MAGNETIC FIELD when locket is opened: spring-damped attraction toward cursor
    if (this.isOpen && !this.isTransitioning && !reducedMotion) {
      const distFromCenter = Math.min(1.4, Math.hypot(pointer.x, pointer.y));
      const targetX = this.baseCenterX + pointer.x * 0.88;
      const targetY = 0.16 + pointer.y * 0.56 + Math.sin(elapsed * 1.35) * 0.032;
      const targetZ = 0.24 + (1 - distFromCenter * 0.45) * 0.26;
      const targetRotY = pointer.x * 0.34;
      const targetRotX = -pointer.y * 0.26;

      // Critically-damped magnetic spring physics
      const stiffness = 28;
      const damping = 0.84;

      this.magVelX = (this.magVelX + (targetX - this.magX) * stiffness * safeDt) * damping;
      this.magVelY = (this.magVelY + (targetY - this.magY) * stiffness * safeDt) * damping;
      this.magVelZ = (this.magVelZ + (targetZ - this.magZ) * stiffness * safeDt) * damping;

      this.magX += this.magVelX * safeDt * 6;
      this.magY += this.magVelY * safeDt * 6;
      this.magZ += this.magVelZ * safeDt * 6;

      this.magRotVelX = (this.magRotVelX + (targetRotX - this.magRotX) * 24 * safeDt) * 0.82;
      this.magRotVelY = (this.magRotVelY + (targetRotY - this.magRotY) * 24 * safeDt) * 0.82;
      this.magRotX += this.magRotVelX * safeDt * 6;
      this.magRotY += this.magRotVelY * safeDt * 6;

      this.assembly.position.set(this.magX, this.magY, this.magZ);
      this.assembly.rotation.set(this.magRotX, this.magRotY, -pointer.x * 0.055);
      this.pendulumPivot.rotation.z = -this.magVelX * 0.08;

      // Dynamic specular highlight follows cursor subtly across brushed gold
      this.keyLight.position.x = -3.2 + pointer.x * 2.8;
      this.keyLight.position.y = 5.8 + pointer.y * 2.0;
    }

    // Smooth hover rim glow on the two keepsake photos
    const leftGlowTarget = this.isOpen && this.hoveredPhoto === 'left' ? 0.85 : 0;
    const rightGlowTarget = this.isOpen && this.hoveredPhoto === 'right' ? 0.85 : 0;
    const leftMat = this.leftGlowRing.material as THREE.MeshBasicMaterial;
    const rightMat = this.rightGlowRing.material as THREE.MeshBasicMaterial;
    leftMat.opacity += (leftGlowTarget - leftMat.opacity) * Math.min(1, safeDt * 9);
    rightMat.opacity += (rightGlowTarget - rightMat.opacity) * Math.min(1, safeDt * 9);

    // Subtle magnetic halo & golden dust drift (attracted gently toward cursor when open!)
    if (!reducedMotion) {
      const attrX = pointer.x * 3.1;
      const attrY = pointer.y * 2.1;
      const count = this.dustPhases.length;

      for (let i = 0; i < count; i++) {
        const ix = i * 3;
        const ph = this.dustPhases[i];
        let tx = this.dustBasePos[ix] + Math.cos(elapsed * 0.35 + ph) * 0.28;
        let ty = this.dustBasePos[ix + 1] + Math.sin(elapsed * 0.42 + ph * 1.3) * 0.26;
        const tz = this.dustBasePos[ix + 2] + Math.sin(elapsed * 0.28 + ph) * 0.18;

        if (this.isOpen) {
          const dx = attrX - tx;
          const dy = attrY - ty;
          const d2 = dx * dx + dy * dy + 0.65;
          const pull = Math.min(0.68, 1.05 / d2);
          tx += dx * pull;
          ty += dy * pull;
        }

        this.dustCurPos[ix] += (tx - this.dustCurPos[ix]) * Math.min(1, safeDt * 2.8);
        this.dustCurPos[ix + 1] += (ty - this.dustCurPos[ix + 1]) * Math.min(1, safeDt * 2.8);
        this.dustCurPos[ix + 2] += (tz - this.dustCurPos[ix + 2]) * Math.min(1, safeDt * 2.8);
      }
      this.dustPoints.geometry.attributes.position.needsUpdate = true;

      if (!this.isTransitioning) {
        this.ambientHalo.position.x += (this.assembly.position.x * 0.65 - this.ambientHalo.position.x) * safeDt * 3;
        this.ambientHalo.position.y += (this.assembly.position.y * 0.65 - this.ambientHalo.position.y) * safeDt * 3;
        this.ambientHalo.material.opacity = (this.isOpen ? 0.32 : 0.22) + Math.sin(elapsed * 1.8) * 0.04;
      }
    }
  }
}
