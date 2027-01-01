import type { ShotKind } from '@corner-pup/core';

export class BadmintonAudio {
  private ctx: AudioContext | null = null;
  private muted = false;

  setMuted(muted: boolean): void {
    this.muted = muted;
  }

  private getContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined' || typeof window.AudioContext !== 'function') {
      return null;
    }
    if (!this.ctx) {
      try {
        this.ctx = new window.AudioContext();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    startHz: number,
    endHz: number,
    durationSec: number,
    gainPeak: number,
    type: OscillatorType = 'sine',
    delaySec = 0,
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const t0 = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startHz, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endHz), t0 + durationSec);

    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(gainPeak, t0 + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + durationSec + 0.02);
  }

  playHit(kind: ShotKind): void {
    if (kind === 'smash' || kind === 'drive' || kind === 'serve smash') {
      this.tone(420, 150, 0.075, 0.08, 'triangle');
    } else if (kind === 'drop' || kind === 'serve drop') {
      this.tone(360, 260, 0.055, 0.045, 'sine');
    } else {
      this.tone(520, 240, 0.065, 0.06, 'triangle');
    }
  }

  playNet(): void {
    this.tone(170, 95, 0.08, 0.05, 'triangle');
  }

  playPoint(humanWon: boolean): void {
    if (humanWon) {
      this.tone(523.25, 523.25, 0.08, 0.045, 'sine', 0);
      this.tone(659.25, 783.99, 0.12, 0.05, 'sine', 0.075);
    } else {
      this.tone(392, 330, 0.11, 0.045, 'sine', 0);
    }
  }

  playMatchOver(humanWon: boolean): void {
    if (humanWon) {
      this.tone(523.25, 523.25, 0.08, 0.05, 'sine', 0);
      this.tone(659.25, 659.25, 0.08, 0.05, 'sine', 0.08);
      this.tone(783.99, 783.99, 0.08, 0.055, 'sine', 0.16);
      this.tone(1046.5, 1046.5, 0.18, 0.06, 'sine', 0.24);
    } else {
      this.tone(440, 392, 0.1, 0.045, 'sine', 0);
      this.tone(392, 329.63, 0.15, 0.045, 'sine', 0.11);
    }
  }
}
