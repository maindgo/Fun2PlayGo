import { GameSettings } from './types';

class ArcadeAudio {
  private ctx: AudioContext | null = null;
  private settings: GameSettings = {
    sfxEnabled: true,
    sfxVolume: 0.75,
    musicEnabled: true,
    musicVolume: 0.42,
    sensitivity: 1.0,
  };
  private platformMuted = false;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private musicActive = false;

  // Catchy nostalgic 16-step arcade chiptune loop (C minor / Eb major arcade vibe)
  private readonly leadNotes = [
    523.25, 0, 622.25, 587.33, 523.25, 0, 392.0, 466.16,
    523.25, 0, 698.46, 622.25, 587.33, 0, 466.16, 0,
    622.25, 0, 783.99, 698.46, 622.25, 0, 523.25, 587.33,
    466.16, 0, 523.25, 392.0, 349.23, 0, 392.0, 0,
  ];
  private readonly bassNotes = [
    130.81, 0, 130.81, 0, 155.56, 0, 155.56, 0,
    174.61, 0, 174.61, 0, 196.0, 0, 146.83, 0,
    155.56, 0, 155.56, 0, 196.0, 0, 196.0, 0,
    116.54, 0, 130.81, 0, 98.0, 0, 130.81, 0,
  ];

  public setPlatformMuted(muted: boolean): void {
    this.platformMuted = muted;
    if (muted) {
      this.stopMusicLoop();
      if (this.ctx && this.ctx.state === 'running') {
        this.ctx.suspend().catch(() => {
          // Ignore
        });
      }
    } else {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {
          // Ignore until next user gesture
        });
      }
      if (this.musicActive && this.settings.musicEnabled && this.settings.musicVolume > 0.001 && this.ctx) {
        this.startMusicLoop();
      }
    }
  }

  public isPlatformMuted(): boolean {
    return this.platformMuted;
  }

  public updateSettings(next: GameSettings): void {
    this.settings = { ...next };
    if (this.platformMuted || !this.settings.musicEnabled || this.settings.musicVolume <= 0.001) {
      this.stopMusicLoop();
    } else if (this.musicActive && this.musicTimer === null && this.ctx) {
      this.startMusicLoop();
    }
  }

  public unlock(): void {
    if (typeof window === 'undefined' || this.platformMuted) return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {
        // Autoplay restriction — will unlock on next gesture
      });
    }
    if (this.musicActive && this.settings.musicEnabled && this.musicTimer === null) {
      this.startMusicLoop();
    }
  }

  public setMusicPlaying(shouldPlay: boolean): void {
    this.musicActive = shouldPlay;
    if (!this.platformMuted && shouldPlay && this.settings.musicEnabled && this.settings.musicVolume > 0.001) {
      this.startMusicLoop();
    } else {
      this.stopMusicLoop();
    }
  }

  private startMusicLoop(): void {
    if (this.platformMuted || this.musicTimer !== null || !this.ctx) return;
    const stepMs = 155; // ~97 BPM eighth notes — upbeat retro brick breaker groove
    this.musicTimer = window.setInterval(() => {
      if (this.platformMuted || !this.ctx || this.ctx.state !== 'running') return;
      if (!this.settings.musicEnabled || this.settings.musicVolume <= 0.001) return;

      const idx = this.musicStep % this.leadNotes.length;
      const lead = this.leadNotes[idx];
      const bass = this.bassNotes[idx];
      const now = this.ctx.currentTime;
      const vol = this.settings.musicVolume * 0.14;

      if (lead > 0) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(lead, now);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(vol * 0.65, now + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.14);
      }

      if (bass > 0) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(bass, now);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(vol * 1.15, now + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.15);
      }

      // Soft retro pulse hi-hat on offbeats
      if (idx % 2 === 1 && idx % 4 !== 3) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(1800, now);
        osc.frequency.exponentialRampToValueAtTime(420, now + 0.035);
        gain.gain.setValueAtTime(vol * 0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.038);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.04);
      }

      this.musicStep += 1;
    }, stepMs);
  }

  private stopMusicLoop(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private tone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    volumeScale = 0.2,
    delay = 0,
  ): void {
    if (this.platformMuted || !this.settings.sfxEnabled || this.settings.sfxVolume <= 0.001) return;
    if (!this.ctx || this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const peak = Math.max(0.001, this.settings.sfxVolume * volumeScale);

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  public playClick(): void {
    this.unlock();
    this.tone(540, 740, 0.06, 'square', 0.11);
  }

  public playStart(): void {
    this.unlock();
    this.tone(330, 330, 0.07, 'square', 0.16, 0);
    this.tone(440, 440, 0.07, 'square', 0.16, 0.06);
    this.tone(587.33, 660, 0.14, 'square', 0.18, 0.12);
  }

  public playPaddleHit(): void {
    this.tone(240, 360, 0.065, 'square', 0.15);
  }

  public playWallHit(): void {
    this.tone(180, 140, 0.045, 'triangle', 0.14);
  }

  public playSteelHit(): void {
    this.tone(860, 620, 0.08, 'triangle', 0.18);
  }

  public playBrickHit(combo: number): void {
    const pitch = Math.min(1100, 300 + combo * 34);
    this.tone(pitch, pitch * 1.18, 0.07, 'square', 0.15);
  }

  public playBrickBreak(combo: number): void {
    const pitch = Math.min(1200, 400 + combo * 42);
    this.tone(pitch, pitch * 1.5, 0.095, 'square', 0.16);
    this.tone(pitch * 0.5, 110, 0.08, 'triangle', 0.14, 0.01);
  }

  public playTntExplosion(): void {
    this.tone(160, 42, 0.32, 'sawtooth', 0.28);
    this.tone(95, 38, 0.38, 'square', 0.22, 0.02);
    this.tone(420, 80, 0.16, 'sawtooth', 0.18, 0.04);
  }

  public playPowerUp(): void {
    this.tone(523.25, 659.25, 0.07, 'square', 0.16, 0);
    this.tone(659.25, 783.99, 0.07, 'square', 0.16, 0.06);
    this.tone(783.99, 1046.5, 0.14, 'square', 0.18, 0.12);
  }

  public playCoin(): void {
    this.tone(987.77, 987.77, 0.055, 'square', 0.14, 0);
    this.tone(1318.51, 1318.51, 0.12, 'square', 0.15, 0.05);
  }

  public playCoinDrop(): void {
    this.unlock();
    // Initial metallic tray bounce clinks
    this.tone(1760, 1480, 0.045, 'triangle', 0.18, 0);
    this.tone(2093, 1661, 0.05, 'triangle', 0.15, 0.055);
    this.tone(2349, 1975, 0.055, 'sine', 0.16, 0.11);
    // Warm rising arcade claim shimmer
    this.tone(987.77, 987.77, 0.06, 'square', 0.13, 0.14);
    this.tone(1318.51, 1318.51, 0.075, 'square', 0.14, 0.2);
    this.tone(1567.98, 1760, 0.18, 'triangle', 0.17, 0.26);
  }

  public playUnlockFanfare(): void {
    this.unlock();
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((freq, idx) => {
      const delay = idx * 0.075;
      const isLast = idx === notes.length - 1;
      this.tone(freq, isLast ? freq * 1.02 : freq, isLast ? 0.34 : 0.1, 'square', isLast ? 0.16 : 0.13, delay);
      this.tone(freq * 0.5, freq * 0.5, isLast ? 0.34 : 0.09, 'triangle', 0.12, delay);
    });
    // High sparkle chime on reveal peak
    this.tone(2093, 2349, 0.22, 'sine', 0.14, 0.34);
  }

  public playLaser(): void {
    this.tone(980, 220, 0.09, 'sawtooth', 0.13);
  }

  public playShieldBounce(): void {
    this.tone(280, 560, 0.16, 'sine', 0.22);
    this.tone(560, 740, 0.12, 'triangle', 0.16, 0.04);
  }

  public playLifeLost(): void {
    this.tone(330, 260, 0.12, 'sawtooth', 0.2, 0);
    this.tone(260, 175, 0.16, 'sawtooth', 0.2, 0.11);
    this.tone(175, 95, 0.26, 'sawtooth', 0.22, 0.22);
  }

  public playLevelClear(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.tone(n, n, idx === notes.length - 1 ? 0.28 : 0.09, 'square', 0.17, idx * 0.085);
    });
  }

  public playGameOver(): void {
    const notes = [392.0, 349.23, 311.13, 261.63];
    notes.forEach((n, idx) => {
      this.tone(n, n * 0.92, idx === notes.length - 1 ? 0.36 : 0.14, 'square', 0.18, idx * 0.12);
    });
  }
}

export const arcadeAudio = new ArcadeAudio();
