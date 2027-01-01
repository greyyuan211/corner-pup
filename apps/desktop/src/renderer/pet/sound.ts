export class PetAudio {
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
    gain.gain.linearRampToValueAtTime(gainPeak, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + durationSec + 0.02);
  }

  playBoop(): void {
    this.tone(440, 640, 0.09, 0.06, 'sine');
  }

  playPet(): void {
    this.tone(523.25, 587.33, 0.1, 0.045, 'sine', 0);
    this.tone(659.25, 740, 0.12, 0.04, 'sine', 0.075);
  }

  playMunch(): void {
    this.tone(190, 105, 0.045, 0.045, 'triangle');
  }

  playEatDone(): void {
    this.tone(523.25, 523.25, 0.09, 0.05, 'sine', 0);
    this.tone(659.25, 659.25, 0.09, 0.05, 'sine', 0.08);
    this.tone(783.99, 880, 0.14, 0.055, 'sine', 0.16);
  }

  playTalk(): void {
    this.tone(392, 510, 0.065, 0.035, 'sine');
  }

  playWake(): void {
    this.tone(330, 440, 0.12, 0.04, 'sine');
  }
}
