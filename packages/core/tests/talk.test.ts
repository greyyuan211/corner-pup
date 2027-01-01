import { describe, expect, it } from 'vitest';
import {
  computeNextTalkDelayMs,
  getAllTalkLines,
  shouldSilenceTalk,
  TalkScheduler,
} from '../src/index.js';

const MIN_MS = 60 * 1000;
const BASE_TIME = Date.UTC(2026, 11, 31, 15, 0, 0);

describe('talk pacing, manners, and line bank (BIB-4/BIB-6 spec)', () => {
  it('enforces 30-60 min for sometimes, 10-20 min for chatty, and null for quiet', () => {
    expect(computeNextTalkDelayMs('quiet', () => 0.5)).toBeNull();

    expect(computeNextTalkDelayMs('sometimes', () => 0)).toBe(30 * MIN_MS);
    expect(computeNextTalkDelayMs('sometimes', () => 0.5)).toBe(45 * MIN_MS);
    expect(computeNextTalkDelayMs('sometimes', () => 1)).toBeCloseTo(60 * MIN_MS, -1);

    expect(computeNextTalkDelayMs('chatty', () => 0)).toBe(10 * MIN_MS);
    expect(computeNextTalkDelayMs('chatty', () => 0.5)).toBe(15 * MIN_MS);
    expect(computeNextTalkDelayMs('chatty', () => 1)).toBeCloseTo(20 * MIN_MS, -1);
  });

  it('stays silent when locked, idle 5 minutes, or behind a full-screen app', () => {
    expect(
      shouldSilenceTalk({ isLocked: false, idleSeconds: 299, isFullscreenAppActive: false }),
    ).toBe(false);
    expect(
      shouldSilenceTalk({ isLocked: true, idleSeconds: 0, isFullscreenAppActive: false }),
    ).toBe(true);
    expect(
      shouldSilenceTalk({ isLocked: false, idleSeconds: 300, isFullscreenAppActive: false }),
    ).toBe(true);
    expect(
      shouldSilenceTalk({ isLocked: false, idleSeconds: 10, isFullscreenAppActive: true }),
    ).toBe(true);
  });

  it('fires scheduled talk only when due and permitted, preferring hungry lines below 30%', () => {
    let now = BASE_TIME;
    const scheduler = new TalkScheduler({ now: () => now, random: () => 0.5 }, 'chatty');
    const clearManners = { isLocked: false, idleSeconds: 12, isFullscreenAppActive: false };
    const hungryNeeds = { full: 22, happy: 70, lastUpdatedAt: now };

    // Chatty with random=0.5 schedules 15 min ahead
    now += 14 * MIN_MS;
    expect(scheduler.pollScheduledTalk('chatty', hungryNeeds, clearManners)).toBeNull();

    // At 15 min, silenced if fullscreen app is running, and rescheduled
    now += 1 * MIN_MS;
    expect(
      scheduler.pollScheduledTalk('chatty', hungryNeeds, {
        isLocked: false,
        idleSeconds: 5,
        isFullscreenAppActive: true,
      }),
    ).toBeNull();

    // Next slot 15 min later with clear manners emits a hungry line
    now += 15 * MIN_MS;
    const result = scheduler.pollScheduledTalk('chatty', hungryNeeds, clearManners);
    expect(result).not.toBeNull();
    expect(result?.category).toBe('hungry');
    expect(result?.text.length).toBeGreaterThan(0);

    // Quiet mode never emits unsolicited lines
    scheduler.setPace('quiet', now);
    now += 120 * MIN_MS;
    expect(scheduler.pollScheduledTalk('quiet', hungryNeeds, clearManners)).toBeNull();
  });

  it('contains at least 60 written lines and uses zero exclamation points', () => {
    const lines = getAllTalkLines();
    expect(lines.length).toBeGreaterThanOrEqual(60);
    for (const line of lines) {
      expect(line).not.toContain('!');
      expect(line.trim().length).toBeGreaterThan(0);
    }
  });
});
