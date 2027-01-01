import { describe, expect, it } from 'vitest';
import {
  SLAM_ANIM_SEC,
  SWING_ANIM_SEC,
  swingProgress,
  swingSeconds,
} from '@corner-pup/core';
import {
  playerPose,
  racketPose,
  REST_RACKET_ANGLE,
  restingPose,
} from '../src/index.js';

// Source: the captain's words on the BIB-25 plan: "hit should have a swing move,
// and smash should have a smash move. Right now, they look like they have the
// same move." A swing is 0.28 s and a slam 0.34 s.

const STEPS = Array.from({ length: 21 }, (_, i) => i / 20);

describe('racket motions', () => {
  it('last 0.28 s for a swing and 0.34 s for a slam', () => {
    expect(SWING_ANIM_SEC).toBe(0.28);
    expect(SLAM_ANIM_SEC).toBe(0.34);
    expect(swingSeconds('swing')).toBe(0.28);
    expect(swingSeconds('slam')).toBe(0.34);
    expect(swingProgress('slam', 0.17)).toBeCloseTo(0.5, 6);
    expect(swingProgress('swing', 0)).toBe(1);
  });

  it('give a swing and a slam different poses at the same point in the motion', () => {
    for (const k of [0.3, 0.4, 0.5, 0.6, 0.7]) {
      const swing = racketPose('swing', k);
      const slam = racketPose('slam', k);
      expect(swing.racketAng).not.toBeCloseTo(slam.racketAng, 1);
    }
    // At the mid-point the swing has the racket up in front, the slam has it coming down.
    expect(racketPose('swing', 0.6).racketAng).toBeLessThan(1);
    expect(racketPose('slam', 0.5).racketAng).toBeGreaterThan(1);
  });

  it('keeps a swing on the ground with a gold ribbon and no frown', () => {
    for (const k of STEPS) {
      const pose = racketPose('swing', k);
      expect(pose.lift).toBe(0);
      expect(pose.brows).toBe(0);
      expect(pose.mouth === null || pose.mouth === 'open').toBe(true);
      expect(pose.trail === null || pose.trail.kind === 'ribbon').toBe(true);
    }
    expect(racketPose('swing', 0.5).trail?.kind).toBe('ribbon');
  });

  it('jumps, frowns and slashes in a slam', () => {
    let peak = 0;
    for (const k of STEPS) {
      peak = Math.max(peak, racketPose('slam', k).lift);
    }
    expect(peak).toBeGreaterThanOrEqual(20);

    const mid = racketPose('slam', 0.5);
    expect(mid.trail?.kind).toBe('slash');
    expect(mid.mouth).toBe('frown');
    expect(mid.brows).toBe(1);
    expect(mid.earLift).toBeGreaterThan(0);
    // The racket is coiled behind the ears (tipped back) before the whip down.
    expect(racketPose('slam', 0.3).racketAng).toBeLessThan(0);
    expect(racketPose('slam', 0.3).handDy).toBeLessThan(-20);
  });

  it('start and end at the resting pose, so nothing jumps when a motion begins or ends', () => {
    for (const kind of ['swing', 'slam'] as const) {
      for (const k of [0, 1]) {
        const pose = racketPose(kind, k);
        expect(pose.racketAng).toBeCloseTo(REST_RACKET_ANGLE, 6);
        expect(pose.lift).toBe(0);
        expect(pose.handDx).toBeCloseTo(0, 6);
        expect(pose.handDy).toBeCloseTo(0, 6);
        expect(pose.trail).toBeNull();
      }
    }
  });

  it('never produces a non-finite number', () => {
    for (const kind of ['swing', 'slam'] as const) {
      for (const k of [-1, ...STEPS, 2]) {
        const pose = racketPose(kind, k);
        for (const n of [pose.racketAng, pose.handDx, pose.handDy, pose.lift, pose.tilt]) {
          expect(Number.isFinite(n)).toBe(true);
        }
      }
    }
  });
});

describe('player pose', () => {
  it('follows the motion the engine recorded, and rests with the serve and dive angles', () => {
    const slam = playerPose({ swingKind: 'slam', swingAnim: SLAM_ANIM_SEC * 0.5 });
    expect(slam.trail?.kind).toBe('slash');

    const swing = playerPose({ swingKind: 'swing', swingAnim: SWING_ANIM_SEC * 0.5 });
    expect(swing.trail?.kind).toBe('ribbon');

    expect(playerPose({ swingKind: 'slam', swingAnim: 0 }).racketAng).toBe(REST_RACKET_ANGLE);
    expect(playerPose({ swingKind: 'swing', swingAnim: 0, serveReady: true }).racketAng).toBe(1.95);
    expect(restingPose({ diving: true }).racketAng).toBe(1.3);
  });
});
