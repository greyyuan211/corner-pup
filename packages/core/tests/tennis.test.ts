import { describe, expect, it } from 'vitest';
import {
  awardTennisPoint,
  BOUNCE_VY,
  canHitTennisBall,
  computeTennisServe,
  countsAsTennisWin,
  createTennisState,
  forecastTennisBall,
  GROUND_Y,
  LEFT_IN,
  NET_X,
  PHYSICS_STEP,
  POINT_PAUSE_SEC,
  RIGHT_IN,
  SLAM_ANIM_SEC,
  solveTennisAngle,
  setupTennisServe,
  solveTennisShot,
  stepTennis,
  stepTennisBall,
  SWING_ANIM_SEC,
  TENNIS_NET_TOP,
  tennisPointLabels,
  tennisPointsServer,
  triggerTennisAction,
  type TennisBallKinematics,
  type TennisConfig,
  type TennisEvent,
  type TennisInputState,
  type TennisState,
} from '../src/index.js';

// Source: BIB-25 approved plan, part tennis-game: real tennis scoring (0/15/30/40,
// deuce, advantage, first to 1/3/6 games, alternating server) or a simple race to
// 7/11/21 points; one-bounce physics with a net that can fault or pop over;
// serves must bounce; volleys or one-bounce returns; 1-player computer levels
// and 2 people on one keyboard.

const TWO_PLAYERS: TennisConfig = {
  mode: '2p',
  cpuLevel: 'normal',
  scoring: 'tennis',
  raceToGames: 3,
  raceToPoints: 7,
  surface: 'grass',
  youPlay: 'little_sister',
  littleSisterName: 'Pip',
  bigSisterName: 'Taro',
};

const ONE_PLAYER: TennisConfig = { ...TWO_PLAYERS, mode: '1p' };
const IDLE: TennisInputState = { left: false, right: false };

function makePrng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function ball(over: Partial<TennisBallKinematics>): TennisBallKinematics {
  return { x: 200, y: 100, vx: 0, vy: 0, spin: 0, net: false, bounces: 0, ...over };
}

function awardMany(state: TennisState, winner: 0 | 1, count: number): TennisEvent[] {
  const events: TennisEvent[] = [];
  for (let i = 0; i < count; i++) awardTennisPoint(state, winner, '', events);
  return events;
}

describe('tennis scoring', () => {
  it('reads points as 0, 15, 30 and 40, then deuce and advantage', () => {
    expect(tennisPointLabels('tennis', [0, 0]).labels).toEqual(['0', '0']);
    expect(tennisPointLabels('tennis', [1, 2]).labels).toEqual(['15', '30']);
    expect(tennisPointLabels('tennis', [3, 1]).labels).toEqual(['40', '15']);
    expect(tennisPointLabels('tennis', [3, 3])).toEqual({
      labels: ['40', '40'],
      call: { type: 'deuce' },
    });
    expect(tennisPointLabels('tennis', [5, 5]).call).toEqual({ type: 'deuce' });
    expect(tennisPointLabels('tennis', [4, 3])).toEqual({
      labels: ['AD', '40'],
      call: { type: 'advantage', player: 0 },
    });
    expect(tennisPointLabels('tennis', [6, 7])).toEqual({
      labels: ['40', 'AD'],
      call: { type: 'advantage', player: 1 },
    });
  });

  it('shows plain numbers in simple points', () => {
    expect(tennisPointLabels('points', [5, 2])).toEqual({ labels: ['5', '2'], call: null });
    expect(tennisPointLabels('points', [3, 3]).call).toBeNull();
  });

  it('wins a game at 4 points with a 2-point lead and starts the next game at love', () => {
    const state = createTennisState(TWO_PLAYERS);
    const events = awardMany(state, 0, 4);
    const last = events[3];
    expect(last).toMatchObject({ type: 'point', winner: 0, gameWon: true });
    expect(state.score).toEqual({ games: [1, 0], points: [0, 0] });
    // The first three points did not finish the game.
    expect(events.slice(0, 3).every((e) => e.type === 'point' && !e.gameWon)).toBe(true);
  });

  it('needs two clear points after deuce, and goes back to deuce when advantage is lost', () => {
    const state = createTennisState(TWO_PLAYERS);
    awardMany(state, 0, 3);
    awardMany(state, 1, 3);
    expect(state.score.points).toEqual([3, 3]);

    awardMany(state, 0, 1);
    expect(state.score.games).toEqual([0, 0]);
    expect(tennisPointLabels('tennis', state.score.points).call).toEqual({
      type: 'advantage',
      player: 0,
    });

    awardMany(state, 1, 1);
    expect(state.score.games).toEqual([0, 0]);
    expect(tennisPointLabels('tennis', state.score.points).call).toEqual({ type: 'deuce' });

    awardMany(state, 1, 1);
    expect(state.score.games).toEqual([0, 0]);
    awardMany(state, 1, 1);
    expect(state.score).toEqual({ games: [0, 1], points: [0, 0] });
  });

  it('changes the server after each game, not after each point', () => {
    const state = createTennisState(TWO_PLAYERS);
    expect(state.server).toBe(0);
    awardMany(state, 1, 3);
    expect(state.server).toBe(0);
    awardMany(state, 1, 1);
    expect(state.server).toBe(1);
    awardMany(state, 0, 4);
    expect(state.server).toBe(0);
  });

  it.each([
    [1, 1],
    [3, 3],
    [6, 6],
  ] as const)('ends a first-to-%i games match after %i game wins and not before', (goal, wins) => {
    const state = createTennisState({ ...TWO_PLAYERS, raceToGames: goal });
    for (let g = 0; g < wins; g++) {
      awardMany(state, 0, 4);
      const events = stepTennis(state, POINT_PAUSE_SEC + 0.05, [IDLE, IDLE]);
      const over = events.find((e) => e.type === 'match_over');
      if (g < wins - 1) {
        expect(over).toBeUndefined();
        expect(state.phase).toBe('serve');
      } else {
        expect(over).toMatchObject({ winner: 0, humanWon: true, mode: '2p' });
        expect(state.phase).toBe('over');
      }
    }
    expect(state.score.games[0]).toBe(goal);
  });

  it('plays a simple race to 7 points with the serve changing hands every 2 points', () => {
    const state = createTennisState({ ...TWO_PLAYERS, scoring: 'points', raceToPoints: 7 });
    const servers: number[] = [];
    for (let i = 0; i < 6; i++) {
      servers.push(state.server);
      awardMany(state, i % 2 === 0 ? 0 : 1, 1);
      stepTennis(state, POINT_PAUSE_SEC + 0.05, [IDLE, IDLE]);
    }
    expect(servers).toEqual([0, 0, 1, 1, 0, 0]);
    expect([0, 1, 2, 3, 4, 5].map(tennisPointsServer)).toEqual([0, 0, 1, 1, 0, 0]);

    // 3-3 so far; the seventh point for Player 1 (after 3 more each way) ends it.
    awardMany(state, 0, 3);
    const events = stepTennis(state, POINT_PAUSE_SEC + 0.05, [IDLE, IDLE]);
    expect(events.find((e) => e.type === 'match_over')).toBeUndefined();
    awardMany(state, 0, 1);
    const end = stepTennis(state, POINT_PAUSE_SEC + 0.05, [IDLE, IDLE]);
    expect(end.find((e) => e.type === 'match_over')).toMatchObject({ winner: 0 });
    expect(state.score.points[0]).toBe(7);
  });

  it('counts only a person beating the computer toward saved wins', () => {
    const base = {
      type: 'match_over' as const,
      winner: 0 as const,
      score: { games: [3, 1] as [number, number], points: [0, 0] as [number, number] },
      bestRally: 4,
    };
    expect(countsAsTennisWin({ ...base, humanWon: true, mode: '1p' })).toBe(true);
    expect(countsAsTennisWin({ ...base, humanWon: false, mode: '1p' })).toBe(false);
    expect(countsAsTennisWin({ ...base, humanWon: true, mode: '2p' })).toBe(false);
  });
});

describe('tennis ball physics', () => {
  it('bounces with the set bounce height and counts each bounce', () => {
    const b = ball({ x: 300, y: GROUND_Y - 120, vx: 0, vy: 0 });
    let bounces = 0;
    for (let i = 0; i < 2000 && bounces < 2; i++) {
      if (stepTennisBall(b, PHYSICS_STEP).bounced) bounces++;
    }
    expect(bounces).toBe(2);
    expect(b.bounces).toBe(2);

    // A ball arriving at 500 px/s leaves the floor at 74 percent of its speed.
    const probe = ball({ x: 300, y: GROUND_Y - 7 - 0.2, vy: 500 });
    const landed = stepTennisBall(probe, PHYSICS_STEP);
    expect(landed.bounced).toBe(true);
    expect(probe.vy).toBeLessThan(0);
    expect(-probe.vy / 500).toBeCloseTo(BOUNCE_VY, 1);
  });

  it('faults the ball that hits the net body and pops one that clips the tape', () => {
    // Low through the net: a fault.
    const low = ball({ x: NET_X - 40, y: TENNIS_NET_TOP + 40, vx: 500, vy: 0 });
    let netHit = false;
    for (let i = 0; i < 60 && !netHit; i++) netHit = stepTennisBall(low, PHYSICS_STEP).net;
    expect(netHit).toBe(true);
    expect(low.net).toBe(true);
    expect(low.vx).toBeLessThan(60);

    // Clipping the tape: pops over slowed, not a fault.
    const cord = ball({ x: NET_X - 40, y: TENNIS_NET_TOP - 2, vx: 500, vy: 0 });
    let corded = false;
    let faulted = false;
    for (let i = 0; i < 60; i++) {
      const r = stepTennisBall(cord, PHYSICS_STEP);
      corded ||= r.cord;
      faulted ||= r.net;
    }
    expect(corded).toBe(true);
    expect(faulted).toBe(false);
    expect(cord.x).toBeGreaterThan(NET_X);

    // Well above the net: clean.
    const clean = ball({ x: NET_X - 40, y: TENNIS_NET_TOP - 90, vx: 500, vy: 0 });
    let any = false;
    for (let i = 0; i < 40; i++) {
      const r = stepTennisBall(clean, PHYSICS_STEP);
      any ||= r.net || r.cord;
    }
    expect(any).toBe(false);
    expect(clean.x).toBeGreaterThan(NET_X);
  });
});

describe('tennis rules in a point', () => {
  function rallyState(): TennisState {
    const state = createTennisState(TWO_PLAYERS);
    state.phase = 'rally';
    return state;
  }

  it('does not let the receiver hit a serve until it has bounced', () => {
    const state = createTennisState(TWO_PLAYERS);
    triggerTennisAction(state, 'hit', IDLE, makePrng(2), 0);
    expect(state.phase).toBe('rally');
    expect(state.ball.serveLive).toBe(true);
    const receiver = state.players[1];
    expect(canHitTennisBall(state, receiver)).toBe(false);
    // Fly the serve to its first bounce.
    let bounced = false;
    for (let i = 0; i < 1200 && !bounced; i++) {
      const events = stepTennis(state, PHYSICS_STEP, [IDLE, IDLE], makePrng(1));
      bounced = events.some((e) => e.type === 'bounce');
      if (!bounced) expect(canHitTennisBall(state, receiver)).toBe(false);
    }
    expect(bounced).toBe(true);
    expect(state.phase).toBe('rally');
    expect(state.ball.bounces).toBe(1);
    expect(canHitTennisBall(state, receiver)).toBe(true);
  });

  it('lets a return be hit on the volley or after one bounce, never after two', () => {
    const state = rallyState();
    state.ball.lastHitter = 0;
    state.ball.serveLive = false;
    state.ball.x = NET_X + 120;
    const receiver = state.players[1];
    state.ball.bounces = 0;
    expect(canHitTennisBall(state, receiver)).toBe(true);
    state.ball.bounces = 1;
    expect(canHitTennisBall(state, receiver)).toBe(true);
    state.ball.bounces = 2;
    expect(canHitTennisBall(state, receiver)).toBe(false);
    // The hitter cannot play their own ball twice.
    state.ball.bounces = 0;
    expect(canHitTennisBall(state, state.players[0])).toBe(false);
  });

  it('gives the point to the hitter when the receiver lets the ball bounce twice', () => {
    const state = rallyState();
    const random = makePrng(4);
    state.ball.lastHitter = 0;
    state.ball.serveLive = false;
    state.rally = 3;
    state.ball.x = NET_X + 300;
    state.ball.y = GROUND_Y - 60;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.bounces = 0;
    state.players[1].x = RIGHT_IN + 24;
    const events: TennisEvent[] = [];
    for (let i = 0; i < 1500 && state.phase === 'rally'; i++) {
      events.push(...stepTennis(state, PHYSICS_STEP, [IDLE, IDLE], random));
    }
    const point = events.find((e) => e.type === 'point');
    expect(point).toMatchObject({ type: 'point', winner: 0, reason: 'bounce' });
    expect(state.score.points).toEqual([1, 0]);
  });

  it('gives the point to the other side for an out ball, a ball into the net and a serve fault', () => {
    // Out: the first bounce lands past the baseline on the far side.
    const out = rallyState();
    out.ball.lastHitter = 0;
    out.ball.serveLive = false;
    out.ball.x = RIGHT_IN + 30;
    out.ball.y = GROUND_Y - 30;
    out.ball.vy = 200;
    out.ball.vx = 40;
    out.players[1].x = NET_X + 60;
    const outEvents: TennisEvent[] = [];
    for (let i = 0; i < 400 && out.phase === 'rally'; i++) {
      outEvents.push(...stepTennis(out, PHYSICS_STEP, [IDLE, IDLE], makePrng(9)));
    }
    expect(outEvents.find((e) => e.type === 'point')).toMatchObject({
      winner: 1,
      reason: 'out',
    });

    // Net: a low ball into the net.
    const net = rallyState();
    net.ball.lastHitter = 0;
    net.ball.serveLive = false;
    net.ball.x = NET_X - 30;
    net.ball.y = TENNIS_NET_TOP + 40;
    net.ball.vx = 600;
    const netEvents: TennisEvent[] = [];
    for (let i = 0; i < 200 && net.phase === 'rally'; i++) {
      netEvents.push(...stepTennis(net, PHYSICS_STEP, [IDLE, IDLE], makePrng(9)));
    }
    expect(netEvents.find((e) => e.type === 'point')).toMatchObject({ winner: 1, reason: 'net' });

    // Serve fault: a serve that lands out loses the point with a serve reason.
    const serve = createTennisState(TWO_PLAYERS);
    triggerTennisAction(serve, 'hit', IDLE, makePrng(1), 0);
    serve.ball.x = RIGHT_IN + 20;
    serve.ball.y = GROUND_Y - 20;
    serve.ball.vx = 30;
    serve.ball.vy = 300;
    const serveEvents: TennisEvent[] = [];
    for (let i = 0; i < 300 && serve.phase === 'rally'; i++) {
      serveEvents.push(...stepTennis(serve, PHYSICS_STEP, [IDLE, IDLE], makePrng(9)));
    }
    expect(serveEvents.find((e) => e.type === 'point')).toMatchObject({
      winner: 1,
      reason: 'serve',
    });
  });

  it('keeps an in-bounds ball alive after its first bounce', () => {
    const state = rallyState();
    state.ball.lastHitter = 0;
    state.ball.serveLive = false;
    state.ball.x = NET_X + 200;
    state.ball.y = GROUND_Y - 30;
    state.ball.vy = 300;
    state.players[1].x = NET_X + 200;
    let bounced = false;
    for (let i = 0; i < 200 && !bounced; i++) {
      bounced = stepTennis(state, PHYSICS_STEP, [IDLE, IDLE], makePrng(2)).some(
        (e) => e.type === 'bounce',
      );
    }
    expect(bounced).toBe(true);
    expect(state.phase).toBe('rally');
    expect(state.ball.x).toBeGreaterThan(LEFT_IN);
    expect(state.ball.x).toBeLessThan(RIGHT_IN);
  });
});

describe('tennis shot solving', () => {
  it('lands a serve and a drive within a few pixels of where they aim', () => {
    for (const [x0, y0, dir, tx, angles, spin] of [
      [150, 226, 1, 640, [16, 12, 20], 1],
      [750, 226, -1, 260, [16, 12, 20], 1],
      [180, 260, 1, 700, [4, 8, 12], 0.3],
      [700, 150, -1, 330, [-14, -9, -4], 0],
    ] as const) {
      const shot = solveTennisShot(x0, y0, dir, angles, tx, spin);
      expect(shot.net).toBe(false);
      expect(Math.abs(shot.x - tx)).toBeLessThan(12);
      // Goes toward the target side.
      expect(Math.sign(shot.vx)).toBe(dir);
    }
  });

  it('makes a steeper, higher ball for a lob than for a drive at the same target', () => {
    const lob = solveTennisAngle(200, 260, 1, 62, 720, -0.4);
    const drive = solveTennisAngle(200, 260, 1, 12, 720, 0.3);
    expect(lob.top).toBeLessThan(drive.top - 150);
    expect(Math.abs(lob.x - 720)).toBeLessThan(12);
  });

  it('puts a topspin serve over the net and into the service area', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const shot = computeTennisServe(150, 226, 1, 'hit', { random: makePrng(seed) });
      expect(shot.solution.net).toBe(false);
      expect(shot.solution.x).toBeGreaterThan(NET_X + 100);
      expect(shot.solution.x).toBeLessThan(RIGHT_IN);
    }
  });

  it('forecasts a bounce then stops at the second one', () => {
    const points = forecastTennisBall(ball({ x: 500, y: 200, vx: 200, vy: 0 }), 5);
    const bounces = points.filter((p) => p.bounced);
    expect(bounces.length).toBeGreaterThanOrEqual(1);
    expect(points[points.length - 1]!.bounces).toBeLessThanOrEqual(2);
  });
});

describe('tennis swings', () => {
  it('uses a swing for Hit and the jump-and-slam for Smash, on the pup that pressed it', () => {
    const state = createTennisState(TWO_PLAYERS);
    state.phase = 'rally';
    state.ball.lastHitter = null;
    const [left, right] = state.players;

    triggerTennisAction(state, 'smash', IDLE, makePrng(1), 1);
    expect(right.swingType).toBe('smash');
    expect(right.swingKind).toBe('slam');
    expect(right.swingAnim).toBeCloseTo(SLAM_ANIM_SEC, 6);
    expect(left.swingAnim).toBe(0);

    triggerTennisAction(state, 'hit', IDLE, makePrng(1), 0);
    expect(left.swingKind).toBe('swing');
    expect(left.swingAnim).toBeCloseTo(SWING_ANIM_SEC, 6);
    expect(left.swingBack).toBe(false);
  });

  it('turns a Hit into a lob only while holding back, away from the net', () => {
    const state = createTennisState(TWO_PLAYERS);
    state.phase = 'rally';
    const [left, right] = state.players;

    // Player 1 is on the left: back is left. Player 2 is on the right: back is right.
    triggerTennisAction(state, 'hit', [{ left: true, right: false }, IDLE], makePrng(1), 0);
    expect(left.swingBack).toBe(true);
    triggerTennisAction(state, 'hit', [{ left: false, right: true }, IDLE], makePrng(1), 0);
    expect(left.swingBack).toBe(false);
    triggerTennisAction(state, 'hit', [IDLE, { left: false, right: true }], makePrng(1), 1);
    expect(right.swingBack).toBe(true);
  });

  it('lets only the server serve, and a serve starts the rally', () => {
    const state = createTennisState(TWO_PLAYERS);
    expect(triggerTennisAction(state, 'hit', IDLE, makePrng(1), 1)).toEqual([]);
    expect(state.phase).toBe('serve');
    const served = triggerTennisAction(state, 'smash', IDLE, makePrng(1), 0);
    expect(served).toEqual([{ type: 'serve', kind: 'serve smash', isHuman: true }]);
    expect(state.phase).toBe('rally');
    expect(state.rally).toBe(1);
  });
});

describe('the computer opponent', () => {
  it.each(['easy', 'normal', 'hard'] as const)(
    'plays whole points and finishes a match at %s level',
    (cpuLevel) => {
      // The computer plays both sides by making player 1 a computer too.
      const state = createTennisState({ ...ONE_PLAYER, cpuLevel, raceToGames: 1 });
      state.players[0].human = false;
      const random = makePrng(21);
      let points = 0;
      let matchOver = false;
      for (let i = 0; i < 120 * 600 && !matchOver; i++) {
        const events = stepTennis(state, PHYSICS_STEP, [IDLE, IDLE], random);
        for (const ev of events) {
          if (ev.type === 'point') points++;
          if (ev.type === 'match_over') matchOver = true;
        }
      }
      expect(matchOver).toBe(true);
      expect(points).toBeGreaterThanOrEqual(4);
      expect(state.score.games[0] + state.score.games[1]).toBe(1);
    },
  );

  it('returns a plain serve most of the time at the hard level', () => {
    let returned = 0;
    const trials = 12;
    for (let seed = 1; seed <= trials; seed++) {
      const state = createTennisState({ ...ONE_PLAYER, cpuLevel: 'hard' });
      const random = makePrng(seed * 7);
      triggerTennisAction(state, 'hit', IDLE, random, 0);
      let hitBack = false;
      for (let i = 0; i < 120 * 6 && state.phase === 'rally' && !hitBack; i++) {
        const events = stepTennis(state, PHYSICS_STEP, [IDLE, IDLE], random);
        hitBack = events.some((e) => e.type === 'hit');
      }
      if (hitBack) returned++;
    }
    expect(returned).toBeGreaterThanOrEqual(Math.floor(trials * 0.6));
  });

  it('serves by itself after a short wait when it is the computer\'s serve', () => {
    const state = createTennisState({ ...ONE_PLAYER });
    state.server = 1;
    setupTennisServe(state);
    const events: TennisEvent[] = [];
    for (let i = 0; i < 120 * 3 && !events.some((e) => e.type === 'serve'); i++) {
      events.push(...stepTennis(state, PHYSICS_STEP, [IDLE, IDLE], makePrng(3)));
    }
    expect(events.find((e) => e.type === 'serve')).toMatchObject({ isHuman: false });
  });
});

describe('2-player tennis on one keyboard', () => {
  it('rallies between two people with each hit coming from the pup that pressed it', () => {
    const state = createTennisState(TWO_PLAYERS);
    expect(state.players.map((p) => p.human)).toEqual([true, true]);
    const random = makePrng(8);
    const hitters: number[] = [];
    for (const ev of triggerTennisAction(state, 'hit', IDLE, random, 0)) {
      if (ev.type === 'serve') hitters.push(state.ball.lastHitter ?? -1);
    }

    // Each side's scripted player walks under the ball and presses Hit when it is in reach.
    for (let i = 0; i < 120 * 30 && state.phase === 'rally'; i++) {
      const b = state.ball;
      const receiver = state.players[b.lastHitter === 0 ? 1 : 0];
      if (b.bounces >= 1) {
        receiver.x = Math.max(
          receiver.side < 0 ? LEFT_IN : NET_X + 40,
          Math.min(receiver.side < 0 ? NET_X - 40 : RIGHT_IN, b.x - receiver.face * 26),
        );
      }
      if (canHitTennisBall(state, receiver)) {
        triggerTennisAction(state, 'hit', IDLE, random, receiver.index);
      }
      for (const ev of stepTennis(state, PHYSICS_STEP, [IDLE, IDLE], random)) {
        if (ev.type === 'hit' || ev.type === 'serve') hitters.push(state.ball.lastHitter ?? -1);
      }
    }
    // A real rally: more than a serve and one return, strictly alternating players.
    expect(hitters.length).toBeGreaterThanOrEqual(4);
    for (let i = 1; i < hitters.length; i++) expect(hitters[i]).not.toBe(hitters[i - 1]);
    expect(hitters[0]).toBe(0);
  });

  it('never gives a saved win for a 2-player match', () => {
    const state = createTennisState({ ...TWO_PLAYERS, raceToGames: 1 });
    awardMany(state, 1, 4);
    const events = stepTennis(state, POINT_PAUSE_SEC + 0.05, [IDLE, IDLE]);
    const over = events.find((e) => e.type === 'match_over');
    expect(over).toMatchObject({ winner: 1, humanWon: true, mode: '2p' });
    expect(over && over.type === 'match_over' && countsAsTennisWin(over)).toBe(false);
  });
});
