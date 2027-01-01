/**
 * Court types and constants that every racket game shares, so the next game
 * draws and scores on the same footing as badminton.
 */

export type SisterRole = 'little' | 'big';
export type CourtSide = -1 | 1;
export type PlayerIndex = 0 | 1;
export type MatchPhase = 'serve' | 'rally' | 'point' | 'over';
/**
 * Why a point ended. Tennis adds a ball that bounced twice ('bounce') and a
 * serve that did not land in ('serve').
 */
export type PointReason = '' | 'out' | 'net' | 'bounce' | 'serve';

/**
 * The two racket motions. A swing is the low-to-high forehand used by Clear,
 * Drop and tennis Hit. A slam is the overhead jump used by Smash.
 */
export type SwingKind = 'swing' | 'slam';

export const SWING_ANIM_SEC = 0.28;
export const SLAM_ANIM_SEC = 0.34;

export function swingSeconds(kind: SwingKind): number {
  return kind === 'slam' ? SLAM_ANIM_SEC : SWING_ANIM_SEC;
}

/** How far through its motion a swing is, 0 at the start and 1 at the end. */
export function swingProgress(kind: SwingKind, remainingSec: number): number {
  const total = swingSeconds(kind);
  return Math.min(1, Math.max(0, 1 - remainingSec / total));
}
