/**
 * The two racket motions, as one pure function of how far through the motion a
 * player is. The game engine records which motion each player is playing, so
 * nothing here guesses it from the shot.
 *
 * Angles are radians in the pup's own frame, before it is flipped to face the
 * net. An angle of 0 holds the racket straight up, and a larger angle turns it
 * clockwise: toward the net, then down.
 */
import { swingProgress, type SwingKind } from '@corner-pup/core';
import type { PupMouthMode } from './pup.js';

export type SwingTrailKind = 'ribbon' | 'slash';

export interface SwingTrail {
  kind: SwingTrailKind;
  /** Racket angle where the streak starts, and where its bright end is now. */
  fromAng: number;
  toAng: number;
  /** 0 to 1. */
  alpha: number;
}

export interface RacketPose {
  racketAng: number;
  /** Hand position relative to where it rests. */
  handDx: number;
  handDy: number;
  /** How far the pup hops off the ground for show, in pixels. */
  lift: number;
  /** Body lean: negative leans back, positive toward the net. */
  tilt: number;
  /** How far the head drops, in pixels. */
  headDip: number;
  /** Extra ear lift. */
  earLift: number;
  /** A frown's eyebrows, 0 to 1. */
  brows: number;
  mouth: PupMouthMode | null;
  trail: SwingTrail | null;
}

export interface RestingPoseInput {
  /** The pup is about to serve, with the racket held up for the toss. */
  serveReady?: boolean;
  diving?: boolean;
}

export const REST_RACKET_ANGLE = 0.9;

function lerp(a: number, b: number, k: number): number {
  return a + (b - a) * k;
}

function ease(k: number): number {
  return k * k * (3 - 2 * k);
}

function easeOut(k: number): number {
  return 1 - (1 - k) * (1 - k);
}

function easeIn(k: number): number {
  return k * k;
}

/** Progress between two points of the motion, held at 0 before and 1 after. */
function between(k: number, from: number, to: number): number {
  return Math.min(1, Math.max(0, (k - from) / (to - from)));
}

/** The racket when no motion is playing. */
export function restingPose(input: RestingPoseInput = {}): RacketPose {
  const racketAng = input.serveReady ? 1.95 : input.diving ? 1.3 : REST_RACKET_ANGLE;
  return {
    racketAng,
    handDx: 0,
    handDy: 0,
    lift: 0,
    tilt: 0,
    headDip: 0,
    earLift: 0,
    brows: 0,
    mouth: null,
    trail: null,
  };
}

// Forehand swing: the racket dips low beside the hip, sweeps up in front of
// the body, and follows through high before it settles.
const SWING_LOW_ANG = 2.4;
const SWING_HIGH_ANG = 0.1;
const SWING_FOLLOW_ANG = -0.55;

function swingPose(k: number): RacketPose {
  let racketAng: number;
  let handDx: number;
  let handDy: number;
  let trail: SwingTrail | null = null;

  if (k < 0.3) {
    const w = ease(between(k, 0, 0.3));
    racketAng = lerp(REST_RACKET_ANGLE, SWING_LOW_ANG, w);
    handDx = lerp(0, -6, w);
    handDy = lerp(0, 10, w);
  } else if (k < 0.7) {
    const s = easeOut(between(k, 0.3, 0.7));
    racketAng = lerp(SWING_LOW_ANG, SWING_HIGH_ANG, s);
    handDx = lerp(-6, 6, s);
    handDy = lerp(10, -6, s);
  } else if (k < 0.85) {
    const f = ease(between(k, 0.7, 0.85));
    racketAng = lerp(SWING_HIGH_ANG, SWING_FOLLOW_ANG, f);
    handDx = lerp(6, 4, f);
    handDy = lerp(-6, -10, f);
  } else {
    const r = ease(between(k, 0.85, 1));
    racketAng = lerp(SWING_FOLLOW_ANG, REST_RACKET_ANGLE, r);
    handDx = lerp(4, 0, r);
    handDy = lerp(-10, 0, r);
  }

  if (k > 0.3 && k < 0.92) {
    trail = {
      kind: 'ribbon',
      fromAng: SWING_LOW_ANG,
      toAng: racketAng,
      alpha: k < 0.7 ? 1 : 1 - between(k, 0.7, 0.92),
    };
  }

  return {
    racketAng,
    handDx,
    handDy,
    lift: 0,
    tilt: 0.1 * Math.sin(Math.PI * between(k, 0.2, 0.85)),
    headDip: 0,
    earLift: 0,
    brows: 0,
    mouth: k > 0.3 && k < 0.8 ? 'open' : null,
    trail,
  };
}

// Overhead slam: a jump, the racket coiled behind the ears, a hard whip
// straight down, then a held follow-through. The pup frowns and its ears lift.
const SLAM_COIL_ANG = -0.9;
const SLAM_END_ANG = 2.3;
const SLAM_HOP_PX = 26;

function slamPose(k: number): RacketPose {
  let racketAng: number;
  let handDx: number;
  let handDy: number;
  let lift: number;
  let tilt: number;
  let trail: SwingTrail | null = null;

  if (k < 0.3) {
    const c = ease(between(k, 0, 0.3));
    racketAng = lerp(REST_RACKET_ANGLE, SLAM_COIL_ANG, c);
    handDx = lerp(0, -4, c);
    handDy = lerp(0, -34, c);
    lift = SLAM_HOP_PX * 0.7 * c;
    tilt = lerp(0, -0.14, c);
  } else if (k < 0.55) {
    const w = easeIn(between(k, 0.3, 0.55));
    racketAng = lerp(SLAM_COIL_ANG, SLAM_END_ANG, w);
    handDx = lerp(-4, 18, w);
    handDy = lerp(-34, -12, w);
    lift = SLAM_HOP_PX * lerp(0.7, 1, Math.sin(Math.PI * between(k, 0.3, 0.42)));
    tilt = lerp(-0.14, 0.2, w);
  } else if (k < 0.8) {
    const h = ease(between(k, 0.55, 0.8));
    racketAng = lerp(SLAM_END_ANG, SLAM_END_ANG + 0.25, h);
    handDx = lerp(18, 16, h);
    handDy = lerp(-12, -6, h);
    lift = SLAM_HOP_PX * (1 - easeOut(between(k, 0.55, 0.8)));
    tilt = lerp(0.2, 0.1, h);
  } else {
    const r = ease(between(k, 0.8, 1));
    racketAng = lerp(SLAM_END_ANG + 0.25, REST_RACKET_ANGLE, r);
    handDx = lerp(16, 0, r);
    handDy = lerp(-6, 0, r);
    lift = 0;
    tilt = lerp(0.1, 0, r);
  }

  if (k > 0.3 && k < 0.88) {
    trail = {
      kind: 'slash',
      fromAng: SLAM_COIL_ANG,
      toAng: racketAng,
      alpha: k < 0.62 ? 1 : 1 - between(k, 0.62, 0.88),
    };
  }

  const braced = k > 0.08 && k < 0.92;
  return {
    racketAng,
    handDx,
    handDy,
    lift,
    tilt,
    headDip: k > 0.3 && k < 0.8 ? 5 : 0,
    earLift: braced ? 0.5 : 0,
    brows: braced ? 1 : 0,
    mouth: braced ? 'frown' : null,
    trail,
  };
}

/** The pose for a motion at a point in it, 0 at its start and 1 at its end. */
export function racketPose(kind: SwingKind, k: number): RacketPose {
  const at = Math.min(1, Math.max(0, k));
  return kind === 'slam' ? slamPose(at) : swingPose(at);
}

export interface PlayerPoseInput {
  swingKind: SwingKind;
  /** Seconds left in the motion; 0 when none is playing. */
  swingAnim: number;
  serveReady?: boolean;
  diving?: boolean;
}

/** The pose a player is in right now. */
export function playerPose(p: PlayerPoseInput): RacketPose {
  if (p.swingAnim > 0) return racketPose(p.swingKind, swingProgress(p.swingKind, p.swingAnim));
  return restingPose({ serveReady: p.serveReady, diving: p.diving });
}
