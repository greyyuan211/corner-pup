import { describe, expect, it } from 'vitest';
import {
  applyFeedComplete,
  applyPet,
  canFeed,
  deriveMood,
  drainNeeds,
} from '../src/index.js';

const HOUR_MS = 60 * 60 * 1000;
const BASE_TIME = Date.UTC(2026, 11, 31, 14, 0, 0);

describe('needs drain and 10% floor (BIB-4/BIB-6 spec)', () => {
  it('drains full over 6 hours and happy over 8 hours from 100 to the 10% floor', () => {
    const start = { full: 100, happy: 100, lastUpdatedAt: BASE_TIME };

    // Halfway through full drain (3h): full loses 45 -> 55; happy loses 33.75 -> 66.25
    const after3h = drainNeeds(start, BASE_TIME + 3 * HOUR_MS);
    expect(after3h.full).toBeCloseTo(55, 5);
    expect(after3h.happy).toBeCloseTo(66.25, 5);

    // At 6h: full hits the 10% floor; happy is 32.5
    const after6h = drainNeeds(start, BASE_TIME + 6 * HOUR_MS);
    expect(after6h.full).toBeCloseTo(10, 5);
    expect(after6h.happy).toBeCloseTo(32.5, 5);

    // At 8h: both are at the 10% floor
    const after8h = drainNeeds(start, BASE_TIME + 8 * HOUR_MS);
    expect(after8h.full).toBe(10);
    expect(after8h.happy).toBe(10);
  });

  it('never drops below the 10% floor even after days away', () => {
    const start = { full: 80, happy: 75, lastUpdatedAt: BASE_TIME };
    const after7Days = drainNeeds(start, BASE_TIME + 7 * 24 * HOUR_MS);
    expect(after7Days.full).toBe(10);
    expect(after7Days.happy).toBe(10);
    expect(after7Days.lastUpdatedAt).toBe(BASE_TIME + 7 * 24 * HOUR_MS);
  });

  it('handles petting, feeding refill, full refusal threshold, and mood', () => {
    const hungryNeeds = { full: 25, happy: 50, lastUpdatedAt: BASE_TIME };
    expect(deriveMood(hungryNeeds, false)).toBe('hungry');
    expect(deriveMood(hungryNeeds, true)).toBe('sleepy');
    expect(canFeed(hungryNeeds)).toBe(true);

    const fed = applyFeedComplete(hungryNeeds, BASE_TIME + 1000);
    expect(fed.full).toBe(100);
    expect(fed.happy).toBeCloseTo(56, 2);
    expect(canFeed(fed)).toBe(false);

    const petted = applyPet(fed, 60, BASE_TIME + 2000);
    expect(petted.happy).toBe(100);
    expect(deriveMood(petted, false)).toBe('happy');
  });
});
