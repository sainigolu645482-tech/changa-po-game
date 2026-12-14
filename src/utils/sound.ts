const SOUND_STORAGE_KEY = 'changapo_audio_settings_v1';

interface PersistedAudioSettings {
  soundEnabled: boolean;
  bgmEnabled: boolean;
  volume: number;
}

function readPersistedAudio(): PersistedAudioSettings {
  if (typeof window === 'undefined') {
    return { soundEnabled: true, bgmEnabled: false, volume: 0.75 };
  }
  try {
    const raw = window.localStorage.getItem(SOUND_STORAGE_KEY);
    if (!raw) return { soundEnabled: true, bgmEnabled: false, volume: 0.75 };
    const parsed = JSON.parse(raw) as Partial<PersistedAudioSettings>;
    return {
      soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true,
      bgmEnabled: typeof parsed.bgmEnabled === 'boolean' ? parsed.bgmEnabled : false,
      volume:
        typeof parsed.volume === 'number' && Number.isFinite(parsed.volume)
          ? Math.max(0, Math.min(1, parsed.volume))
          : 0.75,
    };
  } catch {
    return { soundEnabled: true, bgmEnabled: false, volume: 0.75 };
  }
}

class AudioManager {
  private ctx: AudioContext | null = null;
  private sfxEnabled: boolean;
  private bgmEnabled: boolean;
  private volume: number;
  private bgmTimer: number | null = null;
  private bgmStep = 0;

  private prewarmBound = false;

  constructor() {
    const initial = readPersistedAudio();
    this.sfxEnabled = initial.soundEnabled;
    this.bgmEnabled = initial.bgmEnabled;
    this.volume = initial.volume;
    this.bindGesturePrewarm();
  }

  private bindGesturePrewarm(): void {
    if (typeof window === 'undefined' || this.prewarmBound) return;
    this.prewarmBound = true;
    const warm = () => {
      if (this.sfxEnabled) {
        this.getContext();
      }
    };
    window.addEventListener('pointerdown', warm, { once: true, passive: true, capture: true });
    window.addEventListener('keydown', warm, { once: true, passive: true, capture: true });
  }

  private persist(): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(
        SOUND_STORAGE_KEY,
        JSON.stringify({
          soundEnabled: this.sfxEnabled,
          bgmEnabled: this.bgmEnabled,
          volume: this.volume,
        } satisfies PersistedAudioSettings)
      );
    } catch {
      // Ignore storage failures
    }
  }

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx({ latencyHint: 'interactive' });
      } catch {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public getSettings() {
    return {
      soundEnabled: this.sfxEnabled,
      sfxEnabled: this.sfxEnabled,
      bgmEnabled: this.bgmEnabled,
      volume: this.volume,
    };
  }

  /** Unified master sound toggle affecting all SFX and background audio */
  public setSoundEnabled(enabled: boolean): void {
    this.sfxEnabled = enabled;
    if (!enabled) {
      this.stopBgmLoop();
    } else if (this.bgmEnabled) {
      this.startBgmLoop();
    }
    this.persist();
  }

  public setSfxEnabled(enabled: boolean): void {
    this.setSoundEnabled(enabled);
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    this.persist();
  }

  public setBgmEnabled(enabled: boolean): void {
    this.bgmEnabled = enabled;
    if (enabled && this.sfxEnabled) {
      this.startBgmLoop();
    } else {
      this.stopBgmLoop();
    }
    this.persist();
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    baseGain = 0.08,
    delaySec = 0,
    endFreq?: number
  ): void {
    if (!this.sfxEnabled || this.volume <= 0.01) return;
    const ctx = this.getContext();
    if (!ctx) return;

    const start = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const finalGain = Math.max(0.001, baseGain * this.volume);

    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), start + duration);
    }

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(finalGain, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.onended = () => {
      osc.onended = null;
      try {
        osc.disconnect();
        gain.disconnect();
      } catch {
        // Ignore already-disconnected nodes
      }
    };
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  /** 1. Dice rolling rattle */
  public playDiceRoll(): void {
    const ticks = [0, 0.055, 0.12, 0.19, 0.27, 0.36];
    ticks.forEach((delay, i) => {
      this.playTone(260 + (i % 3) * 65, 0.042, 'triangle', 0.06, delay, 190);
    });
  }

  /** 2. Dice landing thud + chime */
  public playDiceLand(isBonus: boolean): void {
    this.playTone(170, 0.07, 'triangle', 0.09, 0, 95);
    if (isBonus) {
      this.playExtraTurn();
    } else {
      this.playTone(460, 0.09, 'sine', 0.065, 0.03);
    }
  }

  /** 3. Token moving hop */
  public playStep(): void {
    this.playTone(420, 0.055, 'sine', 0.055, 0, 580);
  }

  /** 4. Token landing wooden tap */
  public playTokenLand(): void {
    this.playTone(300, 0.055, 'triangle', 0.07, 0, 180);
  }

  /** 5. Token capture impact */
  public playCapture(): void {
    this.playTone(220, 0.12, 'sawtooth', 0.08, 0, 110);
    this.playTone(660, 0.09, 'triangle', 0.095, 0.04);
    this.playTone(880, 0.18, 'triangle', 0.095, 0.11);
  }

  /** 6. Extra turn arpeggio */
  public playExtraTurn(): void {
    this.playTone(587.33, 0.09, 'sine', 0.08, 0);
    this.playTone(739.99, 0.09, 'sine', 0.08, 0.07);
    this.playTone(880.0, 0.16, 'sine', 0.09, 0.14);
  }

  /** 7. Player turn change gentle chime */
  public playTurnChange(): void {
    this.playTone(392.0, 0.08, 'sine', 0.045, 0, 440);
  }

  /** 8. Button click */
  public playButtonClick(): void {
    this.playTone(620, 0.035, 'triangle', 0.045, 0, 480);
  }

  /** 9. Center token finish & Winning celebration */
  public playFinish(): void {
    this.playTone(523.25, 0.09, 'sine', 0.08, 0);
    this.playTone(659.25, 0.09, 'sine', 0.08, 0.075);
    this.playTone(783.99, 0.18, 'sine', 0.085, 0.15);
  }

  public playVictory(): void {
    const fanfare = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
    fanfare.forEach((freq, i) => {
      this.playTone(freq, i === fanfare.length - 1 ? 0.36 : 0.14, 'triangle', 0.1, i * 0.11);
    });
  }

  /** Gentle procedural pentatonic ambient music loop */
  private startBgmLoop(): void {
    if (this.bgmTimer !== null || typeof window === 'undefined') return;
    const scale = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 440.0, 392.0];
    this.bgmTimer = window.setInterval(() => {
      if (!this.sfxEnabled || !this.bgmEnabled || this.volume <= 0.01) return;
      const ctx = this.getContext();
      if (!ctx || ctx.state !== 'running') return;

      const freq = scale[this.bgmStep % scale.length];
      this.bgmStep += 1;

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);

      const level = 0.028 * this.volume;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(level, now + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.onended = () => {
        osc.onended = null;
        try {
          osc.disconnect();
          gain.disconnect();
        } catch {
          // Ignore already-disconnected nodes
        }
      };
      osc.start(now);
      osc.stop(now + 0.58);
    }, 620);
  }

  public stopBgmLoop(): void {
    if (this.bgmTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }
}

export const soundFX = new AudioManager();
