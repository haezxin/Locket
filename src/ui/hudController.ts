import type { VinylMemory } from '../data/memories';
import type { HoverPayload, SceneMode } from '../scene/stageManager';

export interface HudHandlers {
  onReplayDrop: () => void;
  onBack: () => void;
  onToggleSound: () => void;
  onVolumeChange: (volume: number) => void;
  onNowPlayingClick: () => void;
}

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

export class HudController {
  private readonly appEl = $('app');
  private readonly loaderEl = $('loader');
  private readonly portalVeilEl = $('portal-veil');
  private readonly tooltipEl = $('hover-tooltip');

  private readonly btnBack = $<HTMLButtonElement>('btn-back');
  private readonly btnReplayDrop = $<HTMLButtonElement>('btn-replay-drop');
  private readonly btnSound = $<HTMLButtonElement>('btn-sound');
  private readonly volumeSlider = $<HTMLInputElement>('volume-slider');

  private readonly locketPromptEl = $('locket-prompt');

  private readonly memoryLetterEl = $('memory-letter');
  private readonly letterTrackNumEl = $('letter-track-num');
  private readonly letterDateEl = $('letter-date');
  private readonly letterSalutationEl = $('letter-salutation');
  private readonly letterHeadingEl = $('letter-heading');
  private readonly letterBodyEl = $('letter-body');
  private readonly letterSignoffEl = $('letter-signoff');

  private readonly nowPlayingEl = $('now-playing');
  private readonly npEqEl = $('np-eq');
  private readonly npKickerEl = $('np-kicker');
  private readonly npTitleEl = $('np-title');
  private readonly npHintEl = $('np-hint');

  private letterOpen = false;
  private hasVinyl = false;
  private cabinMode: Exclude<SceneMode, 'locket'> | null = null;
  private tooltipText = '';

  constructor(handlers: HudHandlers) {
    this.btnReplayDrop.addEventListener('click', handlers.onReplayDrop);
    this.btnBack.addEventListener('click', handlers.onBack);
    this.btnSound.addEventListener('click', handlers.onToggleSound);
    this.volumeSlider.addEventListener('input', () => {
      handlers.onVolumeChange(Number(this.volumeSlider.value) / 100);
    });
    $('now-playing-btn').addEventListener('click', handlers.onNowPlayingClick);
    $('btn-close-letter').addEventListener('click', () => this.setLetterOpen(false));
  }

  public hideLoader(): void {
    this.loaderEl.classList.add('is-hidden');
  }

  public setPortalVeil(active: boolean): void {
    this.portalVeilEl.classList.toggle('is-active', active);
  }

  public setVolume(volume: number): void {
    const clamped = Math.max(0, Math.min(1, volume));
    this.volumeSlider.value = String(Math.round(clamped * 100));
  }

  public setMuted(muted: boolean): void {
    this.btnSound.classList.toggle('is-muted', muted);
    this.btnSound.setAttribute('aria-pressed', String(muted));
    this.btnSound.setAttribute('aria-label', muted ? 'Unmute sound' : 'Mute sound');
  }

  public setHoverTooltip(payload: HoverPayload | null): void {
    if (!payload) {
      this.tooltipEl.classList.remove('is-visible');
      return;
    }
    if (payload.label !== this.tooltipText) {
      this.tooltipText = payload.label;
      this.tooltipEl.textContent = payload.label;
    }
    const x = Math.min(window.innerWidth - 240, Math.max(16, payload.clientX + 18));
    const y = Math.max(16, payload.clientY - 40);
    this.tooltipEl.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    this.tooltipEl.classList.add('is-visible');
  }

  public setLocketState(state: 'dropping' | 'closed' | 'open' | 'diving'): void {
    this.appEl.dataset.scene = `locket-${state}`;
    this.cabinMode = null;
    this.btnBack.hidden = true;
    this.nowPlayingEl.hidden = true;
    this.setLetterOpen(false);

    this.btnReplayDrop.hidden = state === 'dropping' || state === 'diving';
    this.locketPromptEl.classList.toggle('is-hidden', state !== 'open');
  }

  public setCabinMode(mode: Exclude<SceneMode, 'locket'>): void {
    this.appEl.dataset.scene = mode;
    this.cabinMode = mode;
    this.locketPromptEl.classList.add('is-hidden');
    this.btnReplayDrop.hidden = true;
    this.btnBack.hidden = false;
    this.nowPlayingEl.hidden = !this.hasVinyl;

    if (mode !== 'cabin-vinyl-focus') this.setLetterOpen(false);
  }

  public setLetterContent(memory: VinylMemory): void {
    this.letterTrackNumEl.textContent = memory.trackNumber;
    this.letterDateEl.textContent = `${memory.subtitle} · ${memory.date}`;
    this.letterSalutationEl.textContent = memory.letter.salutation;
    this.letterHeadingEl.textContent = memory.letter.heading;
    this.letterSignoffEl.textContent = memory.letter.signoff;
    this.letterBodyEl.replaceChildren(
      ...memory.letter.paragraphs.map((para) => {
        const p = document.createElement('p');
        p.textContent = para;
        return p;
      })
    );
    this.letterBodyEl.parentElement?.scrollTo({ top: 0 });
  }

  public setNowPlaying(memory: VinylMemory, state: 'playing' | 'paused' | 'loading'): void {
    this.hasVinyl = true;
    this.npTitleEl.textContent = `${memory.title} — ${memory.subtitle}`;
    this.npKickerEl.textContent = state === 'paused' ? 'Paused' : state === 'loading' ? 'Cueing' : 'Now playing';
    this.npEqEl.classList.toggle('is-paused', state !== 'playing');
    this.npHintEl.textContent =
      state === 'paused'
        ? 'Pick a record from the organizer, or set the stylus back on'
        : 'Drag the stylus off the record, or click it, to pause';
    if (this.cabinMode !== null) {
      this.nowPlayingEl.hidden = false;
    }
  }

  public setLetterOpen(open: boolean): void {
    this.letterOpen = open && this.hasVinyl;
    if (this.letterOpen) this.setHoverTooltip(null);
    this.memoryLetterEl.classList.toggle('is-open', this.letterOpen);
    this.memoryLetterEl.setAttribute('aria-hidden', String(!this.letterOpen));
  }

  public isLetterOpen(): boolean {
    return this.letterOpen;
  }
}
