/**
 * Procedural Web Audio Engine + Optional Custom Audio Track Loader
 * - 6 unique warm romantic compositions (one per vinyl record) with smooth fade out/in
 * - 4 nostalgic warbly analog VHS TV soundtracks (played through a vintage TV speaker filter)
 * - Soft vinyl surface crackle & cabin hearth crackle ambience
 * - Tactile mechanical foley (gold chime, clasp click, needle drop, VHS insert/eject)
 */

interface MelodySpec {
  bpm: number;
  chords: number[][];
  melody: Array<{ step: number; midi: number; dur: number; vel?: number }>;
  timbre: 'waltz-box' | 'rhodes-rain' | 'celesta-sky' | 'harp-meadow' | 'hearth-jazz' | 'grand-waltz';
  stepsPerBar: number;
}

const MELODIES: MelodySpec[] = [
  {
    bpm: 94,
    stepsPerBar: 6,
    timbre: 'waltz-box',
    chords: [
      [53, 57, 60, 64],
      [50, 57, 60, 65],
      [46, 53, 58, 62],
      [48, 55, 60, 64],
    ],
    melody: [
      { step: 0, midi: 69, dur: 2, vel: 0.85 },
      { step: 2, midi: 72, dur: 1, vel: 0.72 },
      { step: 3, midi: 76, dur: 2.5, vel: 0.88 },
      { step: 6, midi: 74, dur: 2, vel: 0.82 },
      { step: 8, midi: 72, dur: 1, vel: 0.7 },
      { step: 9, midi: 69, dur: 2.5, vel: 0.8 },
      { step: 12, midi: 70, dur: 2, vel: 0.84 },
      { step: 14, midi: 69, dur: 1, vel: 0.72 },
      { step: 15, midi: 65, dur: 2.5, vel: 0.76 },
      { step: 18, midi: 67, dur: 2, vel: 0.82 },
      { step: 20, midi: 72, dur: 1.5, vel: 0.75 },
      { step: 22, midi: 74, dur: 2, vel: 0.8 },
    ],
  },
  {
    bpm: 74,
    stepsPerBar: 8,
    timbre: 'rhodes-rain',
    chords: [
      [50, 57, 60, 64],
      [46, 53, 57, 62],
      [48, 55, 59, 64],
      [45, 52, 55, 60],
    ],
    melody: [
      { step: 0, midi: 69, dur: 2.5, vel: 0.75 },
      { step: 3, midi: 72, dur: 1.5, vel: 0.7 },
      { step: 5, midi: 67, dur: 2.5, vel: 0.72 },
      { step: 8, midi: 65, dur: 3, vel: 0.8 },
      { step: 12, midi: 69, dur: 2, vel: 0.72 },
      { step: 14, midi: 67, dur: 1.5, vel: 0.68 },
      { step: 16, midi: 64, dur: 3.5, vel: 0.76 },
      { step: 21, midi: 67, dur: 2, vel: 0.72 },
      { step: 24, midi: 69, dur: 2.5, vel: 0.78 },
      { step: 28, midi: 72, dur: 3, vel: 0.75 },
    ],
  },
  {
    bpm: 82,
    stepsPerBar: 8,
    timbre: 'celesta-sky',
    chords: [
      [51, 55, 58, 62],
      [48, 55, 58, 63],
      [44, 51, 56, 60],
      [46, 53, 58, 62],
    ],
    melody: [
      { step: 0, midi: 75, dur: 2, vel: 0.74 },
      { step: 2, midi: 79, dur: 2, vel: 0.82 },
      { step: 4, midi: 74, dur: 2, vel: 0.75 },
      { step: 6, midi: 70, dur: 2, vel: 0.68 },
      { step: 8, midi: 72, dur: 2.5, vel: 0.78 },
      { step: 11, midi: 75, dur: 2, vel: 0.74 },
      { step: 14, midi: 77, dur: 2, vel: 0.72 },
      { step: 16, midi: 79, dur: 3, vel: 0.84 },
      { step: 20, midi: 75, dur: 2, vel: 0.72 },
      { step: 24, midi: 74, dur: 2.5, vel: 0.78 },
      { step: 28, midi: 70, dur: 3, vel: 0.7 },
    ],
  },
  {
    bpm: 86,
    stepsPerBar: 8,
    timbre: 'harp-meadow',
    chords: [
      [43, 50, 55, 59],
      [48, 55, 59, 64],
      [45, 52, 55, 60],
      [50, 54, 57, 62],
    ],
    melody: [
      { step: 0, midi: 71, dur: 2, vel: 0.8 },
      { step: 2, midi: 74, dur: 1.5, vel: 0.74 },
      { step: 4, midi: 76, dur: 2.5, vel: 0.84 },
      { step: 8, midi: 74, dur: 2, vel: 0.76 },
      { step: 10, midi: 71, dur: 2, vel: 0.72 },
      { step: 12, midi: 67, dur: 3, vel: 0.78 },
      { step: 16, midi: 69, dur: 2, vel: 0.8 },
      { step: 18, midi: 71, dur: 1.5, vel: 0.74 },
      { step: 20, midi: 72, dur: 2.5, vel: 0.82 },
      { step: 24, midi: 74, dur: 3, vel: 0.82 },
      { step: 28, midi: 69, dur: 2.5, vel: 0.74 },
    ],
  },
  {
    bpm: 72,
    stepsPerBar: 8,
    timbre: 'hearth-jazz',
    chords: [
      [45, 52, 56, 61],
      [42, 49, 52, 57],
      [47, 54, 57, 61],
      [40, 47, 52, 56],
    ],
    melody: [
      { step: 0, midi: 73, dur: 2.5, vel: 0.78 },
      { step: 3, midi: 71, dur: 1.5, vel: 0.72 },
      { step: 5, midi: 68, dur: 2.5, vel: 0.74 },
      { step: 8, midi: 69, dur: 3, vel: 0.8 },
      { step: 12, midi: 73, dur: 2, vel: 0.75 },
      { step: 16, midi: 74, dur: 2.5, vel: 0.82 },
      { step: 19, midi: 73, dur: 1.5, vel: 0.74 },
      { step: 21, midi: 71, dur: 2.5, vel: 0.76 },
      { step: 24, midi: 68, dur: 3.5, vel: 0.78 },
      { step: 29, midi: 71, dur: 2, vel: 0.72 },
    ],
  },
  {
    bpm: 90,
    stepsPerBar: 6,
    timbre: 'grand-waltz',
    chords: [
      [48, 55, 60, 64],
      [45, 52, 57, 60],
      [41, 48, 53, 57],
      [43, 50, 55, 59],
    ],
    melody: [
      { step: 0, midi: 76, dur: 2, vel: 0.85 },
      { step: 2, midi: 74, dur: 1, vel: 0.74 },
      { step: 3, midi: 72, dur: 2.5, vel: 0.82 },
      { step: 6, midi: 71, dur: 2, vel: 0.8 },
      { step: 8, midi: 72, dur: 1, vel: 0.74 },
      { step: 9, midi: 76, dur: 2.5, vel: 0.85 },
      { step: 12, midi: 77, dur: 2, vel: 0.86 },
      { step: 14, midi: 76, dur: 1, vel: 0.76 },
      { step: 15, midi: 72, dur: 2.5, vel: 0.8 },
      { step: 18, midi: 74, dur: 3, vel: 0.84 },
      { step: 21, midi: 79, dur: 2.5, vel: 0.86 },
    ],
  },
];

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private ambienceBus: GainNode | null = null;
  private vinylCrackleGain: GainNode | null = null;
  private hearthGain: GainNode | null = null;
  private muted = false;
  private volume = 0.72;

  private schedulerTimer: number | null = null;
  private activeMelodyIndex: number | null = null;
  private stepCursor = 0;
  private isVinylPlaying = false;
  private customAudioEl: HTMLAudioElement | null = null;

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
      this.masterGain.connect(this.ctx.destination);

      // Warm analog low-pass bus for vinyl music
      const musicFilter = this.ctx.createBiquadFilter();
      musicFilter.type = 'lowpass';
      musicFilter.frequency.value = 4400;
      musicFilter.Q.value = 0.7;

      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = 0.85;
      this.musicBus.connect(musicFilter);
      musicFilter.connect(this.masterGain);

      this.ambienceBus = this.ctx.createGain();
      this.ambienceBus.gain.value = 0.5;
      this.ambienceBus.connect(this.masterGain);

      this.setupAmbientBeds();
    }

    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private setupAmbientBeds(): void {
    if (!this.ctx || !this.ambienceBus) return;
    const sr = this.ctx.sampleRate;

    // 1. Soft vinyl crackle & warm hiss
    const vinylLen = sr * 3;
    const vinylBuf = this.ctx.createBuffer(1, vinylLen, sr);
    const vData = vinylBuf.getChannelData(0);
    for (let i = 0; i < vinylLen; i++) {
      const hiss = (Math.random() * 2 - 1) * 0.025;
      const pop = Math.random() < 0.00045 ? (Math.random() * 2 - 1) * 0.42 : 0;
      vData[i] = hiss + pop;
    }

    const vinylSrc = this.ctx.createBufferSource();
    vinylSrc.buffer = vinylBuf;
    vinylSrc.loop = true;

    const vinylFilter = this.ctx.createBiquadFilter();
    vinylFilter.type = 'bandpass';
    vinylFilter.frequency.value = 2600;
    vinylFilter.Q.value = 0.8;

    this.vinylCrackleGain = this.ctx.createGain();
    this.vinylCrackleGain.gain.value = 0.0001;

    vinylSrc.connect(vinylFilter);
    vinylFilter.connect(this.vinylCrackleGain);
    this.vinylCrackleGain.connect(this.ambienceBus);
    vinylSrc.start();

    // 2. Cozy fireplace rumble + wood crackles
    const fireLen = sr * 4;
    const fireBuf = this.ctx.createBuffer(1, fireLen, sr);
    const fData = fireBuf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < fireLen; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.03 * white) / 1.03;
      const crackle = Math.random() < 0.00075 ? (Math.random() * 2 - 1) * 0.55 : 0;
      fData[i] = last * 1.9 + crackle;
    }

    const fireSrc = this.ctx.createBufferSource();
    fireSrc.buffer = fireBuf;
    fireSrc.loop = true;

    const fireFilter = this.ctx.createBiquadFilter();
    fireFilter.type = 'lowpass';
    fireFilter.frequency.value = 950;

    this.hearthGain = this.ctx.createGain();
    this.hearthGain.gain.value = 0.0001;

    fireSrc.connect(fireFilter);
    fireFilter.connect(this.hearthGain);
    this.hearthGain.connect(this.ambienceBus);
    fireSrc.start();
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    const effective = mute ? 0 : this.volume;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(effective, this.ctx.currentTime, 0.06);
    }
    if (this.customAudioEl) {
      this.customAudioEl.muted = mute;
      this.customAudioEl.volume = effective;
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setVolume(next: number): void {
    const clamped = Math.max(0, Math.min(1, next));
    this.volume = clamped;
    if (clamped > 0 && this.muted) this.muted = false;
    else if (clamped === 0) this.muted = true;

    const effective = this.muted ? 0 : this.volume;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(effective, this.ctx.currentTime, 0.04);
    }
    if (this.customAudioEl) {
      this.customAudioEl.muted = this.muted;
      this.customAudioEl.volume = effective;
    }
  }

  public getVolume(): number {
    return this.muted ? 0 : this.volume;
  }

  public setCabinAmbience(active: boolean): void {
    this.unlock();
    if (!this.ctx || !this.hearthGain) return;
    this.hearthGain.gain.setTargetAtTime(active ? 0.3 : 0.0001, this.ctx.currentTime, 0.65);
  }

  public playGoldDropClink(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const freqs = [1318.5, 1975.5, 2637.0];
    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.035);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.035);
      gain.gain.exponentialRampToValueAtTime(0.055 / (idx + 1), now + idx * 0.035 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.035 + 0.75);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + idx * 0.035);
      osc.stop(now + idx * 0.035 + 0.8);
    });
  }

  public playLocketOpen(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    const clickOsc = this.ctx.createOscillator();
    const clickGain = this.ctx.createGain();
    clickOsc.type = 'triangle';
    clickOsc.frequency.setValueAtTime(1600, now);
    clickOsc.frequency.exponentialRampToValueAtTime(340, now + 0.045);
    clickGain.gain.setValueAtTime(0.16, now);
    clickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
    clickOsc.connect(clickGain);
    clickGain.connect(this.masterGain);
    clickOsc.start(now);
    clickOsc.stop(now + 0.06);

    const notes = [65, 69, 72, 76, 81];
    notes.forEach((midi, i) => {
      this.triggerBellNote(midiToFreq(midi), now + 0.08 + i * 0.075, 1.35, 0.07);
    });
  }

  public playPortalSwoosh(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    const len = Math.floor(this.ctx.sampleRate * 1.4);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * 0.3;

    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(240, now);
    filter.frequency.exponentialRampToValueAtTime(1600, now + 0.65);
    filter.frequency.exponentialRampToValueAtTime(320, now + 1.35);
    filter.Q.value = 1.6;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.24, now + 0.52);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.35);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
    src.stop(now + 1.4);

    [53, 60, 69, 76].forEach((m, i) => {
      this.triggerPadNote(midiToFreq(m), now + i * 0.04, 1.6, 0.048);
    });
  }

  public playVinylNeedleDrop(): void {
    this.unlock();
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.09);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  public startVinylTrack(melodyIndex: number, customAudioUrl?: string): void {
    this.unlock();
    this.stopVinylTrack();

    this.activeMelodyIndex = melodyIndex;
    this.isVinylPlaying = true;
    this.stepCursor = 0;

    if (this.ctx && this.musicBus && this.vinylCrackleGain) {
      this.musicBus.gain.setTargetAtTime(0.85, this.ctx.currentTime, 0.2);
      this.vinylCrackleGain.gain.setTargetAtTime(0.22, this.ctx.currentTime, 0.35);
    }

    if (customAudioUrl) {
      this.customAudioEl = new Audio(customAudioUrl);
      this.customAudioEl.loop = true;
      this.customAudioEl.muted = this.muted;
      this.customAudioEl.volume = this.muted ? 0 : this.volume;
      this.customAudioEl.play().catch(() => {
        this.startSynthesizedLoop(melodyIndex);
      });
      return;
    }

    this.startSynthesizedLoop(melodyIndex);
  }

  private startSynthesizedLoop(melodyIndex: number): void {
    const spec = MELODIES[melodyIndex % MELODIES.length];
    const stepMs = (60 / spec.bpm / 2) * 1000;
    const totalSteps = spec.chords.length * spec.stepsPerBar;

    const tick = () => {
      if (!this.isVinylPlaying || !this.ctx) return;
      const now = this.ctx.currentTime + 0.02;
      const stepInLoop = this.stepCursor % totalSteps;

      if (stepInLoop % spec.stepsPerBar === 0) {
        const barIdx = Math.floor(stepInLoop / spec.stepsPerBar);
        const chord = spec.chords[barIdx];
        const barSec = (stepMs * spec.stepsPerBar) / 1000;
        chord.forEach((midi, idx) => {
          this.triggerPadNote(midiToFreq(midi), now + idx * 0.03, barSec * 1.08, 0.042);
        });
      }

      for (const note of spec.melody) {
        if (note.step === stepInLoop) {
          const durSec = (stepMs * note.dur) / 1000;
          const vel = (note.vel ?? 0.78) * 0.088;
          this.triggerLeadNote(midiToFreq(note.midi), now, durSec, vel, spec.timbre);
        }
      }

      this.stepCursor = (this.stepCursor + 1) % totalSteps;
    };

    tick();
    this.schedulerTimer = window.setInterval(tick, stepMs);
  }

  public pauseVinylTrack(): void {
    this.isVinylPlaying = false;
    if (this.schedulerTimer !== null) {
      window.clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
    if (this.customAudioEl) {
      this.customAudioEl.pause();
    }
    if (this.ctx && this.vinylCrackleGain) {
      this.vinylCrackleGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.25);
    }
  }

  public resumeVinylTrack(): void {
    if (this.activeMelodyIndex === null || this.isVinylPlaying) return;
    this.unlock();
    if (this.customAudioEl) {
      this.isVinylPlaying = true;
      this.customAudioEl.play().catch(() => {});
      if (this.ctx && this.vinylCrackleGain) {
        this.vinylCrackleGain.gain.setTargetAtTime(0.22, this.ctx.currentTime, 0.25);
      }
      return;
    }
    this.isVinylPlaying = true;
    if (this.ctx && this.vinylCrackleGain) {
      this.vinylCrackleGain.gain.setTargetAtTime(0.22, this.ctx.currentTime, 0.25);
    }
    this.startSynthesizedLoop(this.activeMelodyIndex);
  }

  public stopVinylTrack(): void {
    this.pauseVinylTrack();
    if (this.customAudioEl) {
      this.customAudioEl.src = '';
      this.customAudioEl = null;
    }
    this.activeMelodyIndex = null;
  }

  private triggerPadNote(freq: number, start: number, dur: number, peakGain: number): void {
    if (!this.ctx || !this.musicBus) return;
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc2.type = 'triangle';
    osc.frequency.setValueAtTime(freq, start);
    osc2.frequency.setValueAtTime(freq * 1.003, start);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(peakGain, start + 0.16);
    gain.gain.exponentialRampToValueAtTime(peakGain * 0.55, start + dur * 0.65);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur + 0.45);

    const osc2Gain = this.ctx.createGain();
    osc2Gain.gain.value = 0.24;

    osc.connect(gain);
    osc2.connect(osc2Gain);
    osc2Gain.connect(gain);
    gain.connect(this.musicBus);

    osc.start(start);
    osc2.start(start);
    osc.stop(start + dur + 0.5);
    osc2.stop(start + dur + 0.5);
  }

  private triggerLeadNote(
    freq: number,
    start: number,
    dur: number,
    peakGain: number,
    timbre: MelodySpec['timbre']
  ): void {
    if (!this.ctx || !this.musicBus) return;
    const osc = this.ctx.createOscillator();
    const overtone = this.ctx.createOscillator();
    const overGain = this.ctx.createGain();
    const gain = this.ctx.createGain();

    if (timbre === 'waltz-box' || timbre === 'celesta-sky') {
      osc.type = 'sine';
      overtone.type = 'sine';
      overtone.frequency.setValueAtTime(freq * 2, start);
      overGain.gain.value = 0.22;
    } else if (timbre === 'harp-meadow') {
      osc.type = 'triangle';
      overtone.type = 'sine';
      overtone.frequency.setValueAtTime(freq * 3, start);
      overGain.gain.value = 0.08;
    } else {
      osc.type = 'sine';
      overtone.type = 'triangle';
      overtone.frequency.setValueAtTime(freq * 2, start);
      overGain.gain.value = 0.14;
    }

    osc.frequency.setValueAtTime(freq, start);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(peakGain, start + 0.018);
    gain.gain.exponentialRampToValueAtTime(peakGain * 0.35, start + Math.max(0.25, dur * 0.7));
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur + 0.65);

    osc.connect(gain);
    overtone.connect(overGain);
    overGain.connect(gain);
    gain.connect(this.musicBus);

    osc.start(start);
    overtone.start(start);
    osc.stop(start + dur + 0.7);
    overtone.stop(start + dur + 0.7);
  }

  private triggerBellNote(freq: number, start: number, dur: number, peakGain: number): void {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(peakGain, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(start);
    osc.stop(start + dur + 0.05);
  }
}
