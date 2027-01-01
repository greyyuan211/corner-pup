import { getTalkLines, getTimeOfDay } from './lines.js';
import { HUNGRY_THRESHOLD } from './needs.js';
import type {
  Clock,
  Language,
  MannersState,
  PetNeeds,
  RandomSource,
  TalkCategory,
  TalkPace,
} from './types.js';

const MINUTE_MS = 60 * 1000;

export const IDLE_SILENCE_SECONDS = 5 * 60;

export const TALK_INTERVALS_MS: Record<Exclude<TalkPace, 'quiet'>, { min: number; max: number }> = {
  sometimes: { min: 30 * MINUTE_MS, max: 60 * MINUTE_MS },
  chatty: { min: 10 * MINUTE_MS, max: 20 * MINUTE_MS },
};

export function shouldSilenceTalk(manners: MannersState): boolean {
  return (
    manners.isLocked ||
    manners.idleSeconds >= IDLE_SILENCE_SECONDS ||
    manners.isFullscreenAppActive
  );
}

export function computeNextTalkDelayMs(pace: TalkPace, random: RandomSource): number | null {
  if (pace === 'quiet') return null;
  const range = TALK_INTERVALS_MS[pace];
  const r = Math.max(0, Math.min(0.999999, random()));
  return range.min + r * (range.max - range.min);
}

export interface ScheduledTalkResult {
  category: TalkCategory;
  text: string;
}

export interface TalkSchedulerDeps {
  now: Clock;
  random: RandomSource;
}

export class TalkScheduler {
  private readonly now: Clock;
  private readonly random: RandomSource;
  private nextTalkAt: number | null = null;
  private readonly lastIndexByCategory = new Map<TalkCategory, number>();

  constructor(deps: TalkSchedulerDeps, initialPace: TalkPace = 'sometimes') {
    this.now = deps.now;
    this.random = deps.random;
    this.scheduleNext(initialPace, this.now());
  }

  getNextTalkAt(): number | null {
    return this.nextTalkAt;
  }

  scheduleNext(pace: TalkPace, fromMs: number = this.now()): number | null {
    const delay = computeNextTalkDelayMs(pace, this.random);
    this.nextTalkAt = delay === null ? null : fromMs + delay;
    return this.nextTalkAt;
  }

  setPace(pace: TalkPace, fromMs: number = this.now()): number | null {
    return this.scheduleNext(pace, fromMs);
  }

  pickLine(category: TalkCategory, language: Language): string {
    const pool = getTalkLines(language, category);
    if (pool.length === 0) return '';
    if (pool.length === 1) return pool[0]!;

    const prev = this.lastIndexByCategory.get(category);
    const rawIdx = Math.floor(Math.max(0, Math.min(0.999999, this.random())) * pool.length);
    const idx = prev !== undefined && rawIdx === prev ? (rawIdx + 1) % pool.length : rawIdx;
    this.lastIndexByCategory.set(category, idx);
    return pool[idx]!;
  }

  pollScheduledTalk(
    pace: TalkPace,
    needs: PetNeeds,
    manners: MannersState,
    language: Language,
  ): ScheduledTalkResult | null {
    if (pace === 'quiet') {
      this.nextTalkAt = null;
      return null;
    }

    const current = this.now();
    if (this.nextTalkAt === null) {
      this.scheduleNext(pace, current);
      return null;
    }

    if (current < this.nextTalkAt) {
      return null;
    }

    // Reschedule before checking manners so a silenced window does not spam on wake.
    this.scheduleNext(pace, current);

    if (shouldSilenceTalk(manners)) {
      return null;
    }

    const category: TalkCategory =
      needs.full < HUNGRY_THRESHOLD
        ? 'hungry'
        : this.random() < 0.3
          ? getTimeOfDay(current)
          : 'any';

    return {
      category,
      text: this.pickLine(category, language),
    };
  }
}
