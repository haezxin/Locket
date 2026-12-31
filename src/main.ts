import './styles/main.css';
import { VINYL_RECORDS } from './data/memories';
import { SoundEngine } from './audio/soundEngine';
import { StageManager, type SceneMode } from './scene/stageManager';
import { HudController } from './ui/hudController';

function hasWebGL(): boolean {
  try {
    const cv = document.createElement('canvas');
    return !!(cv.getContext('webgl2') || cv.getContext('webgl'));
  } catch {
    return false;
  }
}

const isVinylMode = (m: SceneMode) => m === 'cabin-vinyl' || m === 'cabin-vinyl-focus';

function bootstrap(): void {
  const canvas = document.getElementById('stage') as HTMLCanvasElement | null;
  if (!canvas || !hasWebGL()) {
    document.getElementById('loader')?.classList.add('is-hidden');
    const fb = document.getElementById('webgl-fallback');
    if (fb) fb.hidden = false;
    return;
  }

  const sound = new SoundEngine();
  const unlockOnce = () => {
    sound.unlock();
    window.removeEventListener('pointerdown', unlockOnce);
    window.removeEventListener('keydown', unlockOnce);
  };
  window.addEventListener('pointerdown', unlockOnce, { passive: true });
  window.addEventListener('keydown', unlockOnce, { passive: true });

  let stage!: StageManager;
  let hud!: HudController;
  let wasPlayingBeforeDrag = false;

  const rm = () => stage.isReducedMotion();
  const vinyl = () => stage.vinylStation;
  const currentMemory = () => {
    const i = vinyl().getCurrentIndex();
    return i === null ? null : VINYL_RECORDS[i];
  };

  /* ---------------- Locket ---------------- */
  const openLocket = () => {
    if (stage.getMode() !== 'locket' || stage.locketStage.getIsTransitioning() || stage.locketStage.getIsOpen()) return;
    sound.playLocketOpen();
    stage.locketStage.openLocket(rm(), () => hud.setLocketState('open'));
  };

  const enterCabin = (side: 'left' | 'right') => {
    if (stage.getMode() !== 'locket' || !stage.locketStage.getIsOpen() || stage.locketStage.getIsTransitioning()) return;
    hud.setHoverTooltip(null);
    hud.setLocketState('diving');
    sound.playPortalSwoosh();
    stage.locketStage.playPortalDive(
      side,
      stage.camera,
      rm(),
      () => {
        hud.setPortalVeil(true);
        window.setTimeout(() => {
          stage.enterCabin();
          hud.setCabinMode('cabin-vinyl');
          sound.setCabinAmbience(true);
          window.setTimeout(() => hud.setPortalVeil(false), 180);
        }, rm() ? 40 : 420);
      },
      () => {}
    );
  };

  const dropLocket = () => {
    if (stage.getMode() !== 'locket') return;
    hud.setLocketState('dropping');
    stage.locketStage.playDropEntrance(rm(), () => sound.playGoldDropClink(), () => hud.setLocketState('closed'));
  };

  /* ---------------- Record player ---------------- */
  const zoomToTurntable = () => {
    if (stage.getMode() !== 'cabin-vinyl-focus') stage.transitionCabinCamera('cabin-vinyl-focus', 1.3);
    hud.setCabinMode('cabin-vinyl-focus');
  };

  const zoomOutFromTurntable = () => {
    if (stage.getMode() === 'cabin-vinyl-focus') {
      stage.transitionCabinCamera('cabin-vinyl', 1.15);
      hud.setCabinMode('cabin-vinyl');
    }
  };

  const pauseVinyl = () => {
    const m = currentMemory();
    if (!m || vinyl().isBusy()) return;
    vinyl().pause(rm());
    sound.pauseVinylTrack();
    hud.setLetterOpen(false);
    hud.setNowPlaying(m, 'paused');
    zoomOutFromTurntable();
  };

  const resumeVinyl = () => {
    const m = currentMemory();
    if (!m || vinyl().isBusy() || vinyl().getIsPlaying()) return;
    zoomToTurntable();
    vinyl().resume(rm(), () => {
      sound.resumeVinylTrack();
      hud.setNowPlaying(m, 'playing');
      if (stage.getMode() === 'cabin-vinyl-focus') hud.setLetterOpen(true);
    });
  };

  const toggleVinyl = () => {
    if (!currentMemory()) return;
    if (vinyl().getIsPlaying()) pauseVinyl();
    else resumeVinyl();
  };

  const selectVinyl = (index: number) => {
    if (!isVinylMode(stage.getMode()) || vinyl().isBusy()) return;
    hud.setHoverTooltip(null);

    if (index === vinyl().getCurrentIndex()) {
      if (vinyl().getIsPlaying()) {
        zoomToTurntable();
        hud.setLetterOpen(true);
      } else {
        resumeVinyl();
      }
      return;
    }

    hud.setLetterOpen(false);
    zoomToTurntable();
    vinyl().selectVinyl(index, rm(), {
      onSwapStart: (m) => {
        sound.stopVinylTrack();
        hud.setLetterContent(m);
        hud.setNowPlaying(m, 'loading');
      },
      onDiscSeated: () => {
        if (stage.getMode() === 'cabin-vinyl-focus') hud.setLetterOpen(true);
      },
      onNeedleDrop: (m) => {
        sound.playVinylNeedleDrop();
        sound.startVinylTrack(m.melodyIndex, m.audioUrl);
        hud.setNowPlaying(m, 'playing');
      },
    });
  };

  const onArmDragStart = (wasPlaying: boolean) => {
    wasPlayingBeforeDrag = wasPlaying;
    sound.pauseVinylTrack();
  };

  const onArmRelease = (moved: boolean, onRecord: boolean) => {
    const m = currentMemory();
    if (!m) {
      vinyl().parkArm(rm());
      return;
    }
    if (!moved) {
      if (wasPlayingBeforeDrag) pauseVinyl();
      else {
        vinyl().parkArm(rm());
        window.setTimeout(resumeVinyl, rm() ? 0 : 120);
      }
      return;
    }
    if (onRecord) {
      zoomToTurntable();
      vinyl().dropNeedleHere(rm(), () => {
        sound.resumeVinylTrack();
        hud.setNowPlaying(m, 'playing');
        if (stage.getMode() === 'cabin-vinyl-focus') hud.setLetterOpen(true);
      });
    } else {
      pauseVinyl();
    }
  };

  let savedVolume = 0.72;

  const setVolume = (next: number) => {
    sound.unlock();
    const clamped = Math.max(0, Math.min(1, next));
    if (clamped > 0) savedVolume = clamped;
    sound.setVolume(clamped);
    hud.setVolume(clamped);
    hud.setMuted(sound.isMuted());
    stage.vinylStation.setVolumeVisual(clamped);
  };

  const toggleMute = () => {
    sound.unlock();
    const nextMuted = !sound.isMuted();
    if (!nextMuted && sound.getVolume() === 0) {
      setVolume(savedVolume || 0.72);
      return;
    }
    sound.setMuted(nextMuted);
    hud.setMuted(nextMuted);
    hud.setVolume(sound.getVolume());
    stage.vinylStation.setVolumeVisual(sound.getVolume());
  };

  hud = new HudController({
    onReplayDrop: dropLocket,
    onBack: () => {
      hud.setHoverTooltip(null);
      hud.setLetterOpen(false);
      sound.pauseVinylTrack();
      sound.setCabinAmbience(false);
      hud.setPortalVeil(true);
      window.setTimeout(() => {
        stage.returnToLocket();
        hud.setLocketState('open');
        window.setTimeout(() => hud.setPortalVeil(false), 160);
      }, rm() ? 40 : 320);
    },
    onToggleSound: toggleMute,
    onVolumeChange: setVolume,
    onNowPlayingClick: () => {
      if (!currentMemory()) return;
      if (!vinyl().getIsPlaying()) {
        resumeVinyl();
        return;
      }
      if (stage.getMode() !== 'cabin-vinyl-focus') {
        zoomToTurntable();
        hud.setLetterOpen(true);
      } else {
        hud.setLetterOpen(!hud.isLetterOpen());
      }
    },
  });

  stage = new StageManager(canvas, {
    onHoverChange: (p) => hud.setHoverTooltip(p),
    onLocketClick: openLocket,
    onLocketPhotoClick: enterCabin,
    onVinylClick: selectVinyl,
    onTurntableClick: toggleVinyl,
    onArmDragStart,
    onArmRelease,
    onKnobVolumeDelta: (delta) => setVolume(sound.getVolume() + delta),
  });

  window.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    const mode = stage.getMode();
    const key = e.key;

    if (key === 'm' || key === 'M') toggleMute();
    else if (key === 'Escape') {
      if (hud.isLetterOpen()) hud.setLetterOpen(false);
      else if (mode === 'cabin-vinyl-focus') zoomOutFromTurntable();
    } else if ((key === 'l' || key === 'L') && mode === 'cabin-vinyl-focus' && currentMemory()) {
      hud.setLetterOpen(!hud.isLetterOpen());
    } else if (key === ' ' && mode === 'locket') {
      e.preventDefault();
      if (!stage.locketStage.getIsOpen()) openLocket();
      else enterCabin('right');
    } else if (key === ' ' && isVinylMode(mode)) {
      e.preventDefault();
      toggleVinyl();
    } else if (isVinylMode(mode) && key >= '1' && key <= '6') selectVinyl(Number(key) - 1);
  });

  hud.setLocketState('dropping');
  const minDelay = new Promise<void>((r) => window.setTimeout(r, rm() ? 250 : 950));
  const fontsReady = document.fonts ? document.fonts.ready.catch(() => {}) : Promise.resolve();
  Promise.all([minDelay, fontsReady]).then(() => {
    hud.hideLoader();
    window.setTimeout(() => {
      stage.locketStage.playDropEntrance(rm(), () => sound.playGoldDropClink(), () => hud.setLocketState('closed'));
    }, 280);
  });
}

bootstrap();
