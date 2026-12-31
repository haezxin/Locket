import * as THREE from 'three';
import gsap from 'gsap';
import { createWarmStudioEnv } from './textures';
import { LocketStage, type LocketInteractiveHit } from './locketStage';
import { CabinStage } from './cabinStage';
import { VinylStation, type VinylHit } from './vinylStation';

export type SceneMode = 'locket' | 'cabin-vinyl' | 'cabin-vinyl-focus';

export interface HoverPayload {
  label: string;
  clientX: number;
  clientY: number;
}

export interface StageCallbacks {
  onHoverChange: (payload: HoverPayload | null) => void;
  onLocketClick: () => void;
  onLocketPhotoClick: (side: 'left' | 'right') => void;
  onVinylClick: (index: number) => void;
  onTurntableClick: () => void;
  onArmDragStart: (wasPlaying: boolean) => void;
  onArmRelease: (moved: boolean, onRecord: boolean) => void;
  onKnobVolumeDelta: (delta: number) => void;
}

interface CameraPreset {
  pos: THREE.Vector3;
  look: THREE.Vector3;
  fov: number;
}

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

const CAMERA_PRESETS: Record<SceneMode, CameraPreset> = {
  locket: { pos: v(0, 0.02, 7.15), look: v(0, -0.05, 0), fov: 34 },
  // Eye-level: fireplace left, turntable centre-left, thin vinyl organizer right
  'cabin-vinyl': { pos: v(0.02, 0.66, 0.42), look: v(-0.02, 0.24, -1.44), fov: 44 },
  // Top view: turntable left, all 6 thin vinyl records center-right (unobstructed!), letter on far right
  'cabin-vinyl-focus': { pos: v(0.3, 1.96, -1.42), look: v(0.3, 0.15, -1.56), fov: 40 },
};

const MOBILE_PRESETS: Partial<Record<SceneMode, CameraPreset>> = {
  locket: { pos: v(0, 0.02, 8.9), look: v(0, -0.05, 0), fov: 40 },
  'cabin-vinyl': { pos: v(0.18, 0.85, 1.18), look: v(0.12, 0.26, -1.44), fov: 58 },
  'cabin-vinyl-focus': { pos: v(-0.36, 2.3, -0.82), look: v(-0.36, 0.15, -1.12), fov: 46 },
};

export class StageManager {
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;

  public readonly locketStage: LocketStage;
  public readonly cabinStage: CabinStage;
  public readonly vinylStation: VinylStation;

  private readonly cabinGroup = new THREE.Group();
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNdc = new THREE.Vector2(0, 0);
  private pointerClient = { x: 0, y: 0 };
  private pointerDirty = false;
  private readonly lookTarget = new THREE.Vector3(0, -0.05, 0);
  private readonly baseCamPos = new THREE.Vector3().copy(CAMERA_PRESETS.locket.pos);
  private readonly armPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private readonly armHit = new THREE.Vector3();

  private mode: SceneMode = 'locket';
  private isCameraPanning = false;
  private armDragging = false;
  private knobDragging = false;
  private knobLastY = 0;
  private activeCamTl: gsap.core.Timeline | null = null;
  private reducedMotion = false;
  private rafId = 0;
  private lastTime = 0;
  private elapsed = 0;
  private callbacks: StageCallbacks;

  // Adaptive resolution
  private readonly maxDpr: number;
  private dpr: number;
  private frameTimeAcc = 0;
  private frameCount = 0;
  private dprCooldown = 0;

  private currentHit:
    | { kind: 'locket'; data: LocketInteractiveHit }
    | { kind: 'vinyl'; data: VinylHit }
    | null = null;

  constructor(canvas: HTMLCanvasElement, callbacks: StageCallbacks) {
    this.callbacks = callbacks;
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    this.maxDpr = Math.min(window.devicePixelRatio || 1, window.innerWidth < 768 ? 1.5 : 2);
    this.dpr = Math.min(this.maxDpr, 1.5);
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#0c0806');
    this.scene.fog = new THREE.FogExp2('#0e0907', 0.068);
    this.scene.environment = createWarmStudioEnv(this.renderer);

    this.camera = new THREE.PerspectiveCamera(CAMERA_PRESETS.locket.fov, window.innerWidth / window.innerHeight, 0.05, 45);
    this.camera.position.copy(CAMERA_PRESETS.locket.pos);
    this.camera.lookAt(CAMERA_PRESETS.locket.look);

    this.locketStage = new LocketStage();
    this.scene.add(this.locketStage.root);

    this.cabinStage = new CabinStage();
    this.vinylStation = new VinylStation();
    this.cabinGroup.add(this.cabinStage.root, this.vinylStation.root);
    this.cabinGroup.visible = false;
    this.scene.add(this.cabinGroup);

    // Pre-compile cabin shaders now so the portal dive never hitches
    this.cabinGroup.visible = true;
    this.renderer.compile(this.scene, this.camera);
    this.cabinGroup.visible = false;

    this.bindEvents(canvas);
    this.adjustCameraForAspect();
    this.lastTime = performance.now();
    this.rafId = window.requestAnimationFrame(this.loop);
  }

  public getMode(): SceneMode {
    return this.mode;
  }

  public isReducedMotion(): boolean {
    return this.reducedMotion;
  }

  public enterCabin(): void {
    this.activeCamTl?.kill();
    this.isCameraPanning = false;
    this.clearHover(this.renderer.domElement);
    this.mode = 'cabin-vinyl';
    this.locketStage.root.visible = false;
    this.cabinGroup.visible = true;
    this.scene.background = new THREE.Color('#140c08');
    this.scene.fog = new THREE.FogExp2('#150d09', 0.072);
    this.snapCamera('cabin-vinyl');

    if (!this.reducedMotion) {
      const z = this.camera.position.z;
      this.camera.position.z += 0.35;
      gsap.to(this.camera.position, { z, duration: 1.05, ease: 'power3.out' });
    }
  }

  public returnToLocket(): void {
    this.activeCamTl?.kill();
    this.isCameraPanning = false;
    this.clearHover(this.renderer.domElement);
    this.mode = 'locket';
    this.cabinGroup.visible = false;
    this.locketStage.root.visible = true;
    this.locketStage.resetToOpenIdle();
    this.scene.background = new THREE.Color('#0c0806');
    this.scene.fog = new THREE.FogExp2('#0e0907', 0.068);
    this.snapCamera('locket');
  }

  private snapCamera(mode: SceneMode): void {
    const preset = this.getPreset(mode);
    this.baseCamPos.copy(preset.pos);
    this.camera.position.copy(preset.pos);
    this.lookTarget.copy(preset.look);
    this.camera.fov = preset.fov;
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(this.lookTarget);
  }

  public transitionCabinCamera(target: Exclude<SceneMode, 'locket'>, duration = 1.15, onComplete?: () => void): void {
    this.activeCamTl?.kill();
    this.mode = target;
    this.callbacks.onHoverChange(null);
    const preset = this.getPreset(target);

    if (this.reducedMotion) {
      this.snapCamera(target);
      this.isCameraPanning = false;
      onComplete?.();
      return;
    }

    this.isCameraPanning = true;
    const ease = 'power3.inOut';
    this.activeCamTl = gsap
      .timeline({
        onComplete: () => {
          this.baseCamPos.copy(preset.pos);
          this.isCameraPanning = false;
          this.pointerDirty = true;
          onComplete?.();
        },
      })
      .to(this.camera.position, { x: preset.pos.x, y: preset.pos.y, z: preset.pos.z, duration, ease })
      .to(this.lookTarget, { x: preset.look.x, y: preset.look.y, z: preset.look.z, duration, ease }, 0)
      .to(this.camera, { fov: preset.fov, duration, ease, onUpdate: () => this.camera.updateProjectionMatrix() }, 0);
  }

  private getPreset(mode: SceneMode): CameraPreset {
    const portrait = window.innerWidth / Math.max(1, window.innerHeight) < 0.95;
    const p = (portrait && MOBILE_PRESETS[mode]) || CAMERA_PRESETS[mode];
    return { pos: p.pos.clone(), look: p.look.clone(), fov: p.fov };
  }

  private adjustCameraForAspect(): void {
    const preset = this.getPreset(this.mode);
    this.baseCamPos.copy(preset.pos);
    if (!this.isCameraPanning && !this.locketStage.getIsTransitioning()) this.snapCamera(this.mode);
  }

  private setPointer(e: PointerEvent): void {
    this.pointerClient = { x: e.clientX, y: e.clientY };
    this.pointerNdc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
  }

  private bindEvents(canvas: HTMLCanvasElement): void {
    let resizeRaf = 0;
    window.addEventListener('resize', () => {
      cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(() => {
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.adjustCameraForAspect();
      });
    });

    canvas.addEventListener('pointermove', (e) => {
      this.setPointer(e);
      if (this.knobDragging) {
        const dy = this.knobLastY - e.clientY;
        this.knobLastY = e.clientY;
        this.callbacks.onKnobVolumeDelta(dy / 140);
        return;
      }
      if (this.armDragging) {
        this.raycaster.setFromCamera(this.pointerNdc, this.camera);
        if (this.raycaster.ray.intersectPlane(this.armPlane, this.armHit)) this.vinylStation.dragArm(this.armHit);
        return;
      }
      this.pointerDirty = true;
    });

    canvas.addEventListener('pointerdown', (e) => {
      this.setPointer(e);
      this.performRaycast(canvas);
      const hit = this.currentHit;
      if (!hit) return;

      if (hit.kind === 'locket') {
        this.clearHover(canvas);
        if (!this.locketStage.getIsOpen()) this.callbacks.onLocketClick();
        else if (hit.data.type === 'locket-photo' && hit.data.photoSide) this.callbacks.onLocketPhotoClick(hit.data.photoSide);
      } else if (hit.kind === 'vinyl') {
        if (hit.data.type === 'tonearm') {
          const wasPlaying = this.vinylStation.getIsPlaying();
          if (this.vinylStation.beginArmDrag()) {
            this.armDragging = true;
            this.armPlane.constant = -this.vinylStation.getArmPlaneY();
            canvas.setPointerCapture(e.pointerId);
            canvas.style.cursor = 'grabbing';
            this.callbacks.onHoverChange(null);
            this.callbacks.onArmDragStart(wasPlaying);
          }
        } else if (hit.data.type === 'volume-knob') {
          this.knobDragging = true;
          this.knobLastY = e.clientY;
          canvas.setPointerCapture(e.pointerId);
          canvas.style.cursor = 'ns-resize';
          this.callbacks.onHoverChange(null);
        } else if (hit.data.type === 'vinyl-sleeve' && hit.data.index !== undefined) {
          this.callbacks.onVinylClick(hit.data.index);
        } else if (hit.data.type === 'turntable') {
          this.callbacks.onTurntableClick();
        }
      }
    });

    const endDrag = (e: PointerEvent) => {
      if (this.knobDragging) {
        this.knobDragging = false;
        if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
        canvas.style.cursor = 'default';
        this.pointerDirty = true;
        return;
      }
      if (!this.armDragging) return;
      this.armDragging = false;
      if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
      canvas.style.cursor = 'default';
      const res = this.vinylStation.endArmDrag();
      this.callbacks.onArmRelease(res.moved, res.onRecord);
      this.pointerDirty = true;
    };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);

    canvas.addEventListener('pointerleave', () => {
      if (this.armDragging) return;
      this.clearHover(canvas);
    });
  }

  private clearHover(canvas: HTMLCanvasElement): void {
    this.currentHit = null;
    this.locketStage.setHoverState(null);
    this.vinylStation.setHoverIndex(null);
    this.callbacks.onHoverChange(null);
    canvas.style.cursor = 'default';
  }

  private performRaycast(canvas: HTMLCanvasElement): void {
    const topEl = document.elementFromPoint(this.pointerClient.x, this.pointerClient.y);
    if (topEl && topEl !== canvas) {
      this.clearHover(canvas);
      return;
    }
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    this.currentHit = null;
    this.locketStage.setHoverState(null);
    this.vinylStation.setHoverIndex(null);

    const m = this.mode;
    if (m === 'locket') {
      if (!this.locketStage.getIsTransitioning()) {
        const hits = this.raycaster.intersectObjects(this.locketStage.interactables, false);
        if (hits.length) {
          const chosen = this.locketStage.getIsOpen()
            ? hits.find((h) => (h.object.userData.hit as LocketInteractiveHit)?.type === 'locket-photo')
            : hits[0];
          if (chosen) {
            const data = chosen.object.userData.hit as LocketInteractiveHit;
            this.currentHit = { kind: 'locket', data };
            this.locketStage.setHoverState(data);
          }
        }
      }
    } else if (!this.isCameraPanning) {
      const hits = this.raycaster.intersectObjects(this.vinylStation.interactables, false);
      if (hits.length) {
        const arm = hits.find((h) => (h.object.userData.hit as VinylHit).type === 'tonearm');
        const data = (arm ?? hits[0]).object.userData.hit as VinylHit;
        this.currentHit = { kind: 'vinyl', data };
        if (data.type === 'vinyl-sleeve' && data.index !== undefined) this.vinylStation.setHoverIndex(data.index);
      }
    }

    if (this.currentHit) {
      const vt = this.currentHit.kind === 'vinyl' ? this.currentHit.data.type : null;
      canvas.style.cursor = vt === 'tonearm' ? 'grab' : vt === 'volume-knob' ? 'ns-resize' : 'pointer';
      this.callbacks.onHoverChange({ label: this.currentHit.data.label, clientX: this.pointerClient.x, clientY: this.pointerClient.y });
    } else {
      canvas.style.cursor = 'default';
      this.callbacks.onHoverChange(null);
    }
  }

  private adaptResolution(dtMs: number): void {
    this.frameTimeAcc += dtMs;
    this.frameCount++;
    this.dprCooldown -= dtMs;
    if (this.frameCount < 45 || this.dprCooldown > 0) return;
    const avg = this.frameTimeAcc / this.frameCount;
    this.frameTimeAcc = 0;
    this.frameCount = 0;
    let next = this.dpr;
    if (avg > 22 && this.dpr > 0.85) next = Math.max(0.85, this.dpr - 0.25);
    else if (avg < 13.5 && this.dpr < this.maxDpr) next = Math.min(this.maxDpr, this.dpr + 0.25);
    if (next !== this.dpr) {
      this.dpr = next;
      this.renderer.setPixelRatio(next);
      this.dprCooldown = 2500;
    }
  }

  private loop = (now: number): void => {
    this.rafId = window.requestAnimationFrame(this.loop);
    const dtMs = Math.min(now - this.lastTime, 100);
    const dt = dtMs / 1000;
    this.lastTime = now;
    this.elapsed += Math.min(dt, 0.05);

    if (document.hidden) return;
    this.adaptResolution(dtMs);

    if (this.pointerDirty && !this.armDragging) {
      this.pointerDirty = false;
      this.performRaycast(this.renderer.domElement);
    }

    if (this.mode === 'locket') {
      this.locketStage.update(dt, this.elapsed, this.pointerNdc, this.reducedMotion);
      if (!this.locketStage.getIsTransitioning()) this.camera.lookAt(this.lookTarget);
    } else {
      this.cabinStage.update(dt, this.elapsed, this.reducedMotion);
      this.vinylStation.update(dt, this.elapsed, this.reducedMotion, this.camera.quaternion);

      if (!this.isCameraPanning && !this.reducedMotion && !this.armDragging) {
        const s = this.mode === 'cabin-vinyl-focus' ? 0.18 : 1;
        const tx = this.baseCamPos.x + this.pointerNdc.x * 0.065 * s;
        const ty = this.baseCamPos.y + (this.pointerNdc.y * 0.04 + Math.sin(this.elapsed * 0.85) * 0.008) * s;
        const k = Math.min(1, dt * 3.2);
        this.camera.position.x += (tx - this.camera.position.x) * k;
        this.camera.position.y += (ty - this.camera.position.y) * k;
      }
      this.camera.lookAt(this.lookTarget);
    }

    this.renderer.render(this.scene, this.camera);
  };

  public dispose(): void {
    window.cancelAnimationFrame(this.rafId);
    this.renderer.dispose();
  }
}
