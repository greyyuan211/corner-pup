import { describe, expect, it } from 'vitest';
import {
  awardPoint,
  countsAsComputerWin,
  createBadmintonState,
  getHitCenter,
  NET_X,
  PHYSICS_STEP,
  POINT_PAUSE_SEC,
  SLAM_ANIM_SEC,
  stepBadminton,
  SWING_ANIM_SEC,
  triggerBadmintonAction,
  updateBadmintonConfig,
  type BadmintonConfig,
  type BadmintonEvent,
  type BadmintonInputState,
  type RaceToPoints,
} from '../src/index.js';

// Source: BIB-25 approved plan, part badminton-2p (2 people share one keyboard,
// each pup swings on its own, only the server serves, 1-player play is unchanged).

const TWO_PLAYERS: BadmintonConfig = {
  mode: '2p',
  cpuLevel: 'normal',
  raceToPoints: 7,
  youPlay: 'little_sister',
  littleSisterName: 'Pip',
  bigSisterName: 'Taro',
};

const ONE_PLAYER: BadmintonConfig = { ...TWO_PLAYERS, mode: '1p' };

const IDLE: BadmintonInputState = { left: false, right: false };

function makePrng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

describe('2-player badminton: two people on one keyboard', () => {
  it('makes both pups people and lets each move on its own input', () => {
    const state = createBadmintonState(TWO_PLAYERS);
    expect(state.players.map((p) => p.human)).toEqual([true, true]);

    const startX = [state.players[0].x, state.players[1].x];
    // Player 1 holds left while Player 2 holds right, for half a second.
    for (let i = 0; i < 60; i++) {
      stepBadminton(state, PHYSICS_STEP, [
        { left: true, right: false },
        { left: false, right: true },
      ]);
    }
    // Player 1 serves first and is held in place; Player 2 walks toward its baseline.
    expect(state.players[0].x).toBe(startX[0]);
    expect(state.players[1].x).toBeGreaterThan(startX[1]! + 100);

    // After the serve, both move freely: Player 1 left, Player 2 left.
    triggerBadmintonAction(state, 'clear', IDLE, makePrng(3), 0);
    const p0 = state.players[0].x;
    const p1 = state.players[1].x;
    for (let i = 0; i < 20; i++) {
      stepBadminton(state, PHYSICS_STEP, [
        { left: true, right: false },
        { left: true, right: false },
      ]);
    }
    expect(state.players[0].x).toBeLessThan(p0);
    expect(state.players[1].x).toBeLessThan(p1);
  });

  it('swings, slams and dives for one pup without touching the other', () => {
    const state = createBadmintonState(TWO_PLAYERS);
    state.phase = 'rally';
    state.shuttle.lastHitter = null;
    const [left, right] = state.players;

    triggerBadmintonAction(state, 'smash', IDLE, makePrng(1), 1);
    expect(right.swingType).toBe('smash');
    expect(right.swingKind).toBe('slam');
    expect(right.swingAnim).toBeCloseTo(SLAM_ANIM_SEC, 6);
    expect(left.swingAnim).toBe(0);
    expect(left.swingT).toBe(0);

    triggerBadmintonAction(state, 'clear', IDLE, makePrng(1), 0);
    expect(left.swingKind).toBe('swing');
    expect(left.swingAnim).toBeCloseTo(SWING_ANIM_SEC, 6);
    expect(right.swingKind).toBe('slam');

    // Player 2 dives left, using Player 2's own held keys.
    triggerBadmintonAction(
      state,
      'dive',
      [IDLE, { left: true, right: false }],
      makePrng(1),
      1,
    );
    expect(right.mode).toBe('dive');
    expect(right.diveDir).toBe(-1);
    expect(left.mode).toBe('ready');
  });

  it('lets only the server serve, then only the point winner', () => {
    const state = createBadmintonState(TWO_PLAYERS);
    const random = makePrng(5);
    expect(state.server).toBe(0);

    // Player 2 presses every shot key while Player 1 is serving: nothing happens.
    for (const action of ['clear', 'drop', 'smash'] as const) {
      expect(triggerBadmintonAction(state, action, IDLE, random, 1)).toEqual([]);
    }
    expect(state.phase).toBe('serve');

    const served = triggerBadmintonAction(state, 'drop', IDLE, random, 0);
    expect(state.phase).toBe('rally');
    expect(served).toEqual([{ type: 'serve', kind: 'serve drop', isHuman: true }]);
    expect(state.shuttle.lastHitter).toBe(0);

    // Player 2 wins the point and now serves; Player 1 cannot.
    const events: BadmintonEvent[] = [];
    awardPoint(state, 1, '', events);
    stepBadminton(state, POINT_PAUSE_SEC + 0.05, [IDLE, IDLE], random);
    expect(state.phase).toBe('serve');
    expect(state.server).toBe(1);
    expect(triggerBadmintonAction(state, 'clear', IDLE, random, 0)).toEqual([]);
    expect(state.phase).toBe('serve');

    const second = triggerBadmintonAction(state, 'clear', IDLE, random, 1);
    expect(second).toEqual([{ type: 'serve', kind: 'serve clear', isHuman: true }]);
    expect(state.shuttle.lastHitter).toBe(1);
    expect(state.shuttle.vx).toBeLessThan(0);
  });

  it('lets Player 2 return a shuttle that reaches its side', () => {
    const state = createBadmintonState(TWO_PLAYERS);
    const random = makePrng(8);
    triggerBadmintonAction(state, 'clear', IDLE, random, 0);
    const right = state.players[1];
    const hitId = state.shuttle.hitId;

    const c = getHitCenter(right);
    state.shuttle.x = c.x;
    state.shuttle.y = c.y;
    state.shuttle.vx = 10;
    state.shuttle.vy = 10;
    triggerBadmintonAction(state, 'clear', IDLE, random, 1);
    const events = stepBadminton(state, PHYSICS_STEP, [IDLE, IDLE], random);

    expect(state.shuttle.hitId).toBe(hitId + 1);
    expect(state.shuttle.lastHitter).toBe(1);
    expect(events).toContainEqual({ type: 'hit', kind: 'clear', isHuman: true });
    expect(state.shuttle.vx).toBeLessThan(0);
  });

  it('gives both people the same 68 px hit radius and the computer 64', () => {
    const two = createBadmintonState(TWO_PLAYERS);
    expect(getHitCenter(two.players[0]).r).toBe(68);
    expect(getHitCenter(two.players[1]).r).toBe(68);

    const one = createBadmintonState(ONE_PLAYER);
    expect(getHitCenter(one.players[0]).r).toBe(68);
    expect(getHitCenter(one.players[1]).r).toBe(64);
  });

  it.each([7, 11, 21] as const)('ends a 2-player match at %i with no deuce', (target: RaceToPoints) => {
    const state = createBadmintonState({ ...TWO_PLAYERS, raceToPoints: target });
    const random = makePrng(target);
    state.rally = 9;

    const sink: BadmintonEvent[] = [];
    for (let i = 0; i < target - 1; i++) {
      awardPoint(state, 0, '', sink);
      stepBadminton(state, POINT_PAUSE_SEC + 0.05, [IDLE, IDLE], random);
      awardPoint(state, 1, 'out', sink);
      stepBadminton(state, POINT_PAUSE_SEC + 0.05, [IDLE, IDLE], random);
    }
    expect(state.score).toEqual([target - 1, target - 1]);
    expect(state.phase).toBe('serve');

    awardPoint(state, 1, '', sink);
    const end = stepBadminton(state, POINT_PAUSE_SEC + 0.05, [IDLE, IDLE], random);
    expect(state.phase).toBe('over');
    expect(end).toContainEqual({
      type: 'match_over',
      winner: 1,
      humanWon: true,
      mode: '2p',
      score: [target - 1, target],
      bestRally: 9,
    });
  });

  it('keeps a 2-player win out of the computer win count but still counts the best rally', () => {
    const state = createBadmintonState({ ...TWO_PLAYERS, raceToPoints: 7 });
    state.score = [6, 2];
    state.rally = 14;
    const sink: BadmintonEvent[] = [];
    awardPoint(state, 0, '', sink);
    const end = stepBadminton(state, POINT_PAUSE_SEC + 0.05, [IDLE, IDLE]);

    const over = end.find((e) => e.type === 'match_over');
    expect(over).toBeDefined();
    if (over?.type !== 'match_over') return;
    expect(over.bestRally).toBe(14);
    expect(countsAsComputerWin(over)).toBe(false);

    // The same result against the computer does count.
    expect(countsAsComputerWin({ ...over, mode: '1p' })).toBe(true);
    expect(countsAsComputerWin({ ...over, mode: '1p', humanWon: false })).toBe(false);
  });

  it('starts a new match when the player count changes', () => {
    const state = createBadmintonState(ONE_PLAYER);
    state.score = [3, 2];
    expect(state.players[1].human).toBe(false);

    expect(updateBadmintonConfig(state, { mode: '2p' })).toBe(true);
    expect(state.score).toEqual([0, 0]);
    expect(state.players[1].human).toBe(true);

    expect(updateBadmintonConfig(state, { mode: '1p' })).toBe(true);
    expect(state.players[1].human).toBe(false);
    expect(updateBadmintonConfig(state, { cpuLevel: 'hard' })).toBe(false);
  });
});

describe('1-player badminton keeps working as before', () => {
  it('accepts a single input and the four-argument action call', () => {
    const state = createBadmintonState(ONE_PLAYER);
    const before = state.players[1].x;
    for (let i = 0; i < 30; i++) {
      stepBadminton(state, PHYSICS_STEP, { left: false, right: true });
    }
    // The server stands still in the serve phase, and the computer moves on its own.
    expect(state.players[0].x).toBe(NET_X - 270);
    expect(Number.isFinite(state.players[1].x)).toBe(true);
    expect(state.players[1].human).toBe(false);
    expect(before).toBe(NET_X + 230);

    const served = triggerBadmintonAction(state, 'clear', IDLE, makePrng(2));
    expect(served).toEqual([{ type: 'serve', kind: 'serve clear', isHuman: true }]);
    const x = state.players[0].x;
    for (let i = 0; i < 30; i++) {
      stepBadminton(state, PHYSICS_STEP, { left: false, right: true });
    }
    expect(state.players[0].x).toBeGreaterThan(x);
  });

  it('ignores actions aimed at the computer pup', () => {
    const state = createBadmintonState(ONE_PLAYER);
    state.server = 1;
    state.phase = 'serve';
    expect(triggerBadmintonAction(state, 'clear', IDLE, makePrng(2), 1)).toEqual([]);
    expect(state.phase).toBe('serve');
  });

  it('counts a win over the computer and starts a 1-player state from a config with no mode', () => {
    const { mode: _mode, ...legacy } = ONE_PLAYER;
    void _mode;
    const state = createBadmintonState(legacy);
    expect(state.config.mode).toBe('1p');
    expect(state.players[1].human).toBe(false);

    state.score = [6, 0];
    const sink: BadmintonEvent[] = [];
    awardPoint(state, 0, '', sink);
    const end = stepBadminton(state, POINT_PAUSE_SEC + 0.05, IDLE);
    const over = end.find((e) => e.type === 'match_over');
    expect(over?.type === 'match_over' && countsAsComputerWin(over)).toBe(true);
  });
});

describe('racket motion is recorded per player', () => {
  it('plays a swing for Clear and Drop and a slam for Smash', () => {
    const cases = [
      ['clear', 'swing', SWING_ANIM_SEC],
      ['drop', 'swing', SWING_ANIM_SEC],
      ['smash', 'slam', SLAM_ANIM_SEC],
    ] as const;
    for (const [action, kind, seconds] of cases) {
      const state = createBadmintonState(ONE_PLAYER);
      state.phase = 'rally';
      triggerBadmintonAction(state, action, IDLE, makePrng(4));
      expect(state.players[0].swingKind).toBe(kind);
      expect(state.players[0].swingAnim).toBeCloseTo(seconds, 6);
    }
    expect(SWING_ANIM_SEC).toBe(0.28);
    expect(SLAM_ANIM_SEC).toBe(0.34);
  });
});
