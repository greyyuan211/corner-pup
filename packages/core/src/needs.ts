import type { PetMood, PetNeeds } from './types.js';

export const NEEDS_MIN = 10;
export const NEEDS_MAX = 100;

export const FULL_DRAIN_HOURS = 6;
export const HAPPY_DRAIN_HOURS = 8;

const HOUR_MS = 60 * 60 * 1000;

/** Points lost per ms so full drains from 100 to the 10% floor in 6 hours. */
export const FULL_DRAIN_PER_MS = (NEEDS_MAX - NEEDS_MIN) / (FULL_DRAIN_HOURS * HOUR_MS);

/** Points lost per ms so happy drains from 100 to the 10% floor in 8 hours. */
export const HAPPY_DRAIN_PER_MS = (NEEDS_MAX - NEEDS_MIN) / (HAPPY_DRAIN_HOURS * HOUR_MS);

export const HUNGRY_THRESHOLD = 30;
export const FULL_REFUSE_THRESHOLD = 88;
export const HAPPY_THRESHOLD = 65;

export function clampNeed(value: number): number {
  if (!Number.isFinite(value)) return NEEDS_MIN;
  return Math.max(NEEDS_MIN, Math.min(NEEDS_MAX, value));
}

export function drainNeeds(needs: PetNeeds, nowMs: number): PetNeeds {
  const safeNow = Number.isFinite(nowMs) ? nowMs : needs.lastUpdatedAt;
  const elapsedMs = Math.max(0, safeNow - needs.lastUpdatedAt);
  const full = clampNeed(needs.full - elapsedMs * FULL_DRAIN_PER_MS);
  const happy = clampNeed(needs.happy - elapsedMs * HAPPY_DRAIN_PER_MS);
  return {
    full,
    happy,
    lastUpdatedAt: Math.max(needs.lastUpdatedAt, safeNow),
  };
}

export function applyPet(needs: PetNeeds, amount: number, nowMs: number): PetNeeds {
  const drained = drainNeeds(needs, nowMs);
  const gain = Number.isFinite(amount) ? Math.max(0, amount) : 0;
  return {
    full: drained.full,
    happy: clampNeed(drained.happy + gain),
    lastUpdatedAt: drained.lastUpdatedAt,
  };
}

export function canFeed(needs: PetNeeds): boolean {
  return needs.full <= FULL_REFUSE_THRESHOLD;
}

export function applyFeedComplete(needs: PetNeeds, nowMs: number): PetNeeds {
  const drained = drainNeeds(needs, nowMs);
  return {
    full: NEEDS_MAX,
    happy: clampNeed(drained.happy + 6),
    lastUpdatedAt: drained.lastUpdatedAt,
  };
}

export function deriveMood(needs: PetNeeds, isSleeping: boolean): PetMood {
  if (isSleeping) return 'sleepy';
  if (needs.full < HUNGRY_THRESHOLD) return 'hungry';
  if (needs.happy >= HAPPY_THRESHOLD) return 'happy';
  return 'content';
}
