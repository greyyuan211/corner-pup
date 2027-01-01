import { describe, expect, it } from 'vitest';
import {
  awardPoint,
  computeReturnShot,
  computeServeShot,
  createBadmintonState,
  GROUND_Y,
  LEFT_IN,
  NET_TOP,
  NET_X,
  PHYSICS_STEP,
  POINT_PAUSE_SEC,
  RIGHT_IN,
  simulateShuttleLanding,
  stepBadminton,
  stepShuttle,
  triggerBadmintonAction,
  type BadmintonConfig,
  type BadmintonEvent,
  type CourtSide,
  type CpuLevel,
  type RaceToPoints,
  type ShotInput,
} from '../src/index.js';

function makePrng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

const DEFAULT_CONFIG: BadmintonConfig = {
  cpuLevel: 'normal',
  raceToPoints: 7,
  youPlay: 'little_sister',
  littleSisterName: 'Pip',
  bigSisterName: 'Pepper',
};

describe('badminton shot solver and landing physics', () => {
  it('lands human serves (L high, K short, J drive) inside the opponent court and over the net', () => {
    const random = makePrng(42);
    const serveTypes: readonly ShotInput[] = ['clear', 'drop', 'smash'];
    const sides: readonly CourtSide[] = [-1, 1];

    for (const side of sides) {
      const dir = (-side) as CourtSide;
      const playerX = NET_X + side * 270;
      const face = (-side) as CourtSide;
      const hx = playerX + face * 42;
      const hy = GROUND_Y - 40;

      for (const type of serveTypes) {
        for (let sample = 0; sample < 5; sample++) {
          const shot = computeServeShot(hx, hy, dir, type, { random });
          const landed = simulateShuttleLanding(hx, hy, shot.vx, shot.vy);

          expect(landed.net).toBe(false);
          if (dir > 0) {
            expect(landed.x).toBeGreaterThan(NET_X + 20);
            expect(landed.x).toBeLessThanOrEqual(RIGHT_IN);
          } else {
            expect(landed.x).toBeLessThan(NET_X - 20);
            expect(landed.x).toBeGreaterThanOrEqual(LEFT_IN);
          }
        }
      }
    }
  });

  it('lands clears and drops inside the opponent court from realistic rally positions', () => {
    const random = makePrng(1337);
    const leftPositions: ReadonlyArray<readonly [number, number]> = [
      [110, GROUND_Y - 90], // backcourt overhead
      [180, GROUND_Y - 125], // backcourt jump
      [260, GROUND_Y - 85], // midcourt neutral
      [350, GROUND_Y - 60], // frontcourt low
      [375, NET_TOP - 25], // frontcourt high
    ];

    for (const [x0, y0] of leftPositions) {
      for (const shotType of ['clear', 'drop'] as const) {
        for (let sample = 0; sample < 4; sample++) {
          const shot = computeReturnShot(x0, y0, 1, shotType, { random });
          const landed = simulateShuttleLanding(x0, y0, shot.vx, shot.vy);
          expect(landed.net).toBe(false);
          expect(landed.x).toBeGreaterThan(NET_X + 25);
          expect(landed.x).toBeLessThanOrEqual(RIGHT_IN);
        }
      }
    }

    // Mirror realistic positions on the right side
    const rightPositions: ReadonlyArray<readonly [number, number]> = [
      [790, GROUND_Y - 90],
      [640, GROUND_Y - 85],
      [540, GROUND_Y - 60],
      [525, NET_TOP - 25],
    ];
    for (const [x0, y0] of rightPositions) {
      for (const shotType of ['clear', 'drop'] as const) {
        const shot = computeReturnShot(x0, y0, -1, shotType, { random });
        const landed = simulateShuttleLanding(x0, y0, shot.vx, shot.vy);
        expect(landed.net).toBe(false);
        expect(landed.x).toBeLessThan(NET_X - 25);
        expect(landed.x).toBeGreaterThanOrEqual(LEFT_IN);
      }
    }
  });

  it('produces a downward smash when high, a drive when low, and a lift when diving', () => {
    const random = makePrng(77);

    const highSmash = computeReturnShot(280, NET_TOP - 40, 1, 'smash', { random });
    expect(highSmash.kind).toBe('smash');
    expect(highSmash.vy).toBeGreaterThan(0);
    const smashLand = simulateShuttleLanding(280, NET_TOP - 40, highSmash.vx, highSmash.vy);
    expect(smashLand.net).toBe(false);
    expect(smashLand.x).toBeGreaterThan(NET_X + 60);
    expect(smashLand.x).toBeLessThanOrEqual(RIGHT_IN);

    const lowDrive = computeReturnShot(260, GROUND_Y - 55, 1, 'smash', { random });
    expect(lowDrive.kind).toBe('drive');
    const driveLand = simulateShuttleLanding(260, GROUND_Y - 55, lowDrive.vx, lowDrive.vy);
    expect(driveLand.net).toBe(false);
    expect(driveLand.x).toBeGreaterThan(NET_X + 60);
    expect(driveLand.x).toBeLessThanOrEqual(RIGHT_IN);

    const diveLift = computeReturnShot(310, GROUND_Y - 28, 1, 'smash', {
      isDive: true,
      random,
    });
    expect(diveLift.kind).toBe('lift');
    const liftLand = simulateShuttleLanding(310, GROUND_Y - 28, diveLift.vx, diveLift.vy);
    expect(liftLand.net).toBe(false);
    expect(liftLand.x).toBeGreaterThan(NET_X + 80);
    expect(liftLand.x).toBeLessThanOrEqual(RIGHT_IN);
  });

  it('stops a shuttle at the solid net when it crosses below NET_TOP', () => {
    const sh = { x: NET_X - 8, y: NET_TOP + 35, vx: 600, vy: 0, net: false };
    const hitNet = stepShuttle(sh, 1 / 60);
    expect(hitNet).toBe(true);
    expect(sh.net).toBe(true);
    expect(sh.x).toBe(NET_X - 3);
    expect(sh.vx).toBeLessThan(0);
  });
});

describe('badminton scoring, rules, and computer player', () => {
  it('ends at the race-to target (7, 11, 21) with no deuce and the point winner serving next', () => {
    const targets: readonly RaceToPoints[] = [7, 11, 21];

    for (const target of targets) {
      const state = createBadmintonState({ ...DEFAULT_CONFIG, raceToPoints: target });
      const keys = { left: false, right: false };

      // Reach tied (target - 1) to (target - 1) alternating winners
      for (let i = 0; i < target - 1; i++) {
        const eventsA: BadmintonEvent[] = [];
        state.rally = i + 2;
        awardPoint(state, 0, '', eventsA);
        expect(state.server).toBe(0);
        expect(state.score).toEqual([i + 1, i]);
        stepBadminton(state, POINT_PAUSE_SEC + 0.05, keys);
        expect(state.phase).toBe('serve');
        expect(state.server).toBe(0);

        const eventsB: BadmintonEvent[] = [];
        state.rally = i + 3;
        awardPoint(state, 1, 'Out', eventsB);
        expect(state.server).toBe(1);
        expect(state.score).toEqual([i + 1, i + 1]);
        stepBadminton(state, POINT_PAUSE_SEC + 0.05, keys);
        expect(state.phase).toBe('serve');
        expect(state.server).toBe(1);
      }

      expect(state.score).toEqual([target - 1, target - 1]);
      expect(state.bestRally).toBe(target + 1);

      // Winning point at (target - 1)-(target - 1) ends the match immediately (no deuce)
      const finalEvents: BadmintonEvent[] = [];
      awardPoint(state, 0, '', finalEvents);
      expect(state.score).toEqual([target, target - 1]);

      const endEvents = stepBadminton(state, POINT_PAUSE_SEC + 0.05, keys);
      expect(state.phase).toBe('over');
      expect(endEvents).toContainEqual({
        type: 'match_over',
        winner: 0,
        humanWon: true,
        score: [target, target - 1],
        bestRally: target + 1,
      });
    }
  });

  it('awards Out and Into the net points to the opponent with short messages', () => {
    const keys = { left: false, right: false };

    // Out beyond RIGHT_IN hit by human (player 0) -> CPU (player 1) scores with "Out"
    const stateOut = createBadmintonState(DEFAULT_CONFIG);
    stateOut.phase = 'rally';
    stateOut.rally = 3;
    stateOut.shuttle.x = RIGHT_IN + 40;
    stateOut.shuttle.y = GROUND_Y - 1;
    stateOut.shuttle.vx = 100;
    stateOut.shuttle.vy = 200;
    stateOut.shuttle.lastHitter = 0;
    const outEvents = stepBadminton(stateOut, PHYSICS_STEP, keys);
    expect(stateOut.phase).toBe('point');
    expect(stateOut.score).toEqual([0, 1]);
    expect(stateOut.server).toBe(1);
    expect(stateOut.why).toBe('Out');
    expect(stateOut.msg).toBe('Pepper scores');
    expect(outEvents.some((e) => e.type === 'point' && e.reason === 'Out')).toBe(true);

    // Into the net landing on human side -> CPU scores with "Into the net"
    const stateNet = createBadmintonState(DEFAULT_CONFIG);
    stateNet.phase = 'rally';
    stateNet.shuttle.x = NET_X - 6;
    stateNet.shuttle.y = GROUND_Y - 1;
    stateNet.shuttle.vx = -20;
    stateNet.shuttle.vy = 200;
    stateNet.shuttle.net = true;
    stateNet.shuttle.lastHitter = 0;
    stepBadminton(stateNet, PHYSICS_STEP, keys);
    expect(stateNet.score).toEqual([0, 1]);
    expect(stateNet.why).toBe('Into the net');
  });

  it('enforces one hit per side so the last hitter cannot strike the shuttle again', () => {
    const state = createBadmintonState(DEFAULT_CONFIG);
    const random = makePrng(99);
    const keys = { left: false, right: false };

    triggerBadmintonAction(state, 'clear', keys, random);
    expect(state.phase).toBe('rally');
    expect(state.shuttle.lastHitter).toBe(0);
    const hitIdAfterServe = state.shuttle.hitId;

    // Human swings right next to their own served shuttle; must not double-hit.
    state.players[0].swingT = 0.2;
    state.players[0].swingType = 'smash';
    stepBadminton(state, PHYSICS_STEP, keys, random);
    expect(state.shuttle.hitId).toBe(hitIdAfterServe);
  });

  it('runs Easy, Normal, and Hard computer players stably without NaN across rallies', () => {
    const levels: readonly CpuLevel[] = ['easy', 'normal', 'hard'];
    const keys = { left: false, right: false };

    for (const cpuLevel of levels) {
      const random = makePrng(cpuLevel.length * 917);
      const state = createBadmintonState({ ...DEFAULT_CONFIG, cpuLevel });
      // Let CPU serve and play against a second CPU by setting human=false for rally stability check
      state.players[0].human = false;
      state.server = 1;

      let totalPoints = 0;
      for (let step = 0; step < 3600; step++) {
        const events = stepBadminton(state, PHYSICS_STEP, keys, random);
        for (const ev of events) {
          if (ev.type === 'point') totalPoints++;
        }
        expect(Number.isFinite(state.shuttle.x)).toBe(true);
        expect(Number.isFinite(state.shuttle.y)).toBe(true);
        expect(Number.isFinite(state.players[0].x)).toBe(true);
        expect(Number.isFinite(state.players[1].x)).toBe(true);
        if (state.phase === 'over') break;
      }
      expect(totalPoints).toBeGreaterThan(0);
      expect(state.bestRally).toBeGreaterThanOrEqual(1);
    }
  });
});
