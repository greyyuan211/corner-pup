/**
 * Tennis, side view. Everything here is pure: the game window steps the state
 * and draws it, and the tests step the same state without a screen.
 *
 * The ball flies with low drag, bounces once on the floor and may be hit before
 * or after that bounce. A serve has to bounce in the far half. A ball that
 * bounces twice, lands out, or hits the net loses the point for whoever failed.
 */
import {
  swingSeconds,
  type CourtSide,
  type MatchPhase,
  type PlayerIndex,
  type PointReason,
  type SisterRole,
  type SwingKind,
} from './court.js';
import {
  BANNER_SEC,
  CPU_SERVE_DELAY_SEC,
  GROUND_Y,
  JUMP_VY,
  LEFT_IN,
  NET_X,
  PHYSICS_STEP,
  PLAYER_GRAVITY,
  PLAYER_SPEED,
  POINT_PAUSE_SEC,
  RIGHT_IN,
  SWING_WINDOW_SEC,
  type BadmintonInputState,
  type BadmintonInputs,
  type HitFx,
} from './badminton.js';
import type {
  CpuLevel,
  GameMode,
  PlayAsSister,
  RaceToGames,
  RaceToPoints,
  RandomSource,
  TennisScoring,
  TennisSurface,
} from './types.js';

/** Where the tape on top of the net sits. The net is lower than in badminton. */
export const TENNIS_NET_TOP = 268;
export const TENNIS_GRAVITY = 940;
export const TENNIS_DRAG = 0.00022;
export const BALL_RADIUS = 7;
/** How much of the ball's speed a bounce keeps: straight up, and along the floor. */
export const BOUNCE_VY = 0.74;
export const BOUNCE_VX = 0.9;
/** Topspin pulls the ball down, backspin holds it up. */
export const SPIN_ACCEL = 260;
/** A ball that touches the tape this close to the top pops over. */
export const NET_CORD_BAND = 6;
/** A landing slower than this is a roll, not a bounce. */
export const BOUNCE_MIN_SPEED = 120;
export const ROLL_DEAD_SEC = 0.3;

export type TennisInput = 'hit' | 'smash';
export type TennisAction = 'jump' | TennisInput;
export type TennisShotKind = 'serve' | 'serve smash' | 'hit' | 'lob' | 'smash' | 'drive';

export type TennisInputState = BadmintonInputState;
export type TennisInputs = BadmintonInputs;

export interface TennisCpuProfile {
  speed: number;
  react: number;
  miss: number;
  noise: number;
  /** Chance of a big mistake: a ball hit long or into the net. */
  big: number;
  smash: number;
  lob: number;
  jump: number;
}

export const TENNIS_CPU_PROFILES: Record<CpuLevel, TennisCpuProfile> = {
  easy: { speed: 0.72, react: 0.3, miss: 0.12, noise: 70, big: 0.08, smash: 0.1, lob: 0.12, jump: 0 },
  normal: { speed: 0.9, react: 0.15, miss: 0.05, noise: 40, big: 0.04, smash: 0.3, lob: 0.25, jump: 0.35 },
  hard: { speed: 1.0, react: 0.08, miss: 0.02, noise: 22, big: 0.015, smash: 0.55, lob: 0.35, jump: 0.75 },
};

export interface TennisBallKinematics {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Above 0 is topspin, below 0 is backspin. It ends at the first bounce. */
  spin: number;
  net: boolean;
  /** Bounces since the last hit. */
  bounces: number;
}

export interface TennisStepResult {
  net: boolean;
  cord: boolean;
  bounced: boolean;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function rnd(min: number, max: number, random: RandomSource): number {
  return min + random() * (max - min);
}

/** Moves the ball one step: flight, the net, and the floor. */
export function stepTennisBall(b: TennisBallKinematics, dt: number): TennisStepResult {
  const result: TennisStepResult = { net: false, cord: false, bounced: false };
  const sp = Math.hypot(b.vx, b.vy);
  b.vx += -TENNIS_DRAG * sp * b.vx * dt;
  b.vy += (TENNIS_GRAVITY - TENNIS_DRAG * sp * b.vy + SPIN_ACCEL * b.spin) * dt;
  const px = b.x;
  const py = b.y;
  b.x += b.vx * dt;
  b.y += b.vy * dt;

  if (!b.net && px !== b.x && (px - NET_X) * (b.x - NET_X) <= 0) {
    const k = (NET_X - px) / (b.x - px);
    const yAtNet = py + (b.y - py) * k;
    if (yAtNet + BALL_RADIUS >= TENNIS_NET_TOP) {
      const from = px < NET_X ? -1 : 1;
      if (yAtNet < TENNIS_NET_TOP + NET_CORD_BAND) {
        // The ball clips the tape and pops over, slowed.
        b.x = NET_X - from * 3;
        b.vx *= 0.42;
        b.vy = -(110 + Math.abs(b.vy) * 0.1);
        result.cord = true;
      } else {
        b.net = true;
        b.x = NET_X + from * 3;
        b.vx = -b.vx * 0.12;
        b.vy = Math.abs(b.vy) * 0.2;
        result.net = true;
      }
    }
  }

  const floor = GROUND_Y - BALL_RADIUS;
  if (b.y >= floor && b.vy > 0) {
    const incoming = b.vy;
    b.y = floor;
    b.spin = 0;
    if (incoming >= BOUNCE_MIN_SPEED || b.bounces === 0) {
      b.vy = -incoming * BOUNCE_VY;
      b.vx *= BOUNCE_VX;
      b.bounces++;
      result.bounced = true;
    } else {
      b.vy = 0;
      b.vx *= Math.max(0, 1 - 2.2 * dt);
    }
  }
  return result;
}

export interface TennisLanding {
  /** Where the ball first touches the floor. */
  x: number;
  net: boolean;
  cord: boolean;
  /** The highest point the ball reaches, as a y value. */
  top: number;
}

export interface TennisShotSolution extends TennisLanding {
  vx: number;
  vy: number;
}

/** Follows a ball from a hit to its first bounce. */
export function simulateTennisLanding(
  x0: number,
  y0: number,
  vx: number,
  vy: number,
  spin: number,
): TennisLanding {
  const b: TennisBallKinematics = { x: x0, y: y0, vx, vy, spin, net: false, bounces: 0 };
  let top = y0;
  let cord = false;
  for (let i = 0; i < 1200; i++) {
    const r = stepTennisBall(b, PHYSICS_STEP);
    if (r.cord) cord = true;
    if (b.y < top) top = b.y;
    if (r.net || r.bounced) break;
  }
  return { x: b.x, net: b.net, cord, top };
}

/** Finds the speed at one launch angle that puts the first bounce at `tx`. */
export function solveTennisAngle(
  x0: number,
  y0: number,
  dir: CourtSide,
  deg: number,
  tx: number,
  spin: number,
): TennisShotSolution {
  const a = (deg * Math.PI) / 180;
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  let lo = 80;
  let hi = 2600;
  for (let i = 0; i < 22; i++) {
    const mid = (lo + hi) / 2;
    const res = simulateTennisLanding(x0, y0, dir * mid * ca, -mid * sa, spin);
    if (res.net || (res.x - tx) * dir < 0) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  const s = (lo + hi) / 2;
  const r = simulateTennisLanding(x0, y0, dir * s * ca, -s * sa, spin);
  return { vx: dir * s * ca, vy: -s * sa, ...r };
}

/** Tries each angle in turn and keeps the first that lands close, else the best. */
export function solveTennisShot(
  x0: number,
  y0: number,
  dir: CourtSide,
  angles: readonly number[],
  tx: number,
  spin: number,
): TennisShotSolution {
  let best: TennisShotSolution | null = null;
  let bestScore = Number.POSITIVE_INFINITY;
  for (const deg of angles) {
    const r = solveTennisAngle(x0, y0, dir, deg, tx, spin);
    const sc =
      (r.net ? 10000 : 0) + Math.abs(r.x - tx) + (r.cord ? 150 : 0) + (r.top < -150 ? 400 : 0);
    if (sc < bestScore) {
      bestScore = sc;
      best = r;
    }
    if (sc < 30) break;
  }
  return best ?? solveTennisAngle(x0, y0, dir, angles[0] ?? 20, tx, spin);
}

export interface TennisForecastPoint {
  x: number;
  y: number;
  vy: number;
  t: number;
  /** Bounces so far at this point, counting the ones before the forecast. */
  bounces: number;
  /** True at the step where the ball touches the floor. */
  bounced: boolean;
}

/** Where the ball will be over the next `durationSec`, bounces included. */
export function forecastTennisBall(
  ball: TennisBallKinematics,
  durationSec: number,
): TennisForecastPoint[] {
  const b: TennisBallKinematics = { ...ball };
  const out: TennisForecastPoint[] = [];
  let t = 0;
  while (t < durationSec) {
    const r = stepTennisBall(b, 1 / 60);
    t += 1 / 60;
    out.push({ x: b.x, y: b.y, vy: b.vy, t, bounces: b.bounces, bounced: r.bounced });
    if (b.net || b.bounces >= 2) break;
  }
  return out;
}

export interface TennisShotOptions {
  cpuLevel?: CpuLevel;
  random?: RandomSource;
}

export interface ComputedTennisShot {
  vx: number;
  vy: number;
  tx: number;
  spin: number;
  kind: TennisShotKind;
  netErr: boolean;
  solution: TennisShotSolution;
}

function clampTarget(tx: number): number {
  return clamp(tx, LEFT_IN + 20, RIGHT_IN - 20);
}

export function computeTennisServe(
  x0: number,
  y0: number,
  dir: CourtSide,
  type: TennisInput,
  options?: TennisShotOptions,
): ComputedTennisShot {
  const random = options?.random ?? Math.random;
  let tx: number;
  let angles: readonly number[];
  let spin: number;
  if (type === 'hit') {
    tx = NET_X + dir * rnd(170, 300, random);
    angles = [16, 12, 20, 8, 24];
    spin = 1;
  } else {
    tx = NET_X + dir * rnd(250, 340, random);
    angles = [5, 2, 8, -2, 11];
    spin = 0.3;
  }
  if (options?.cpuLevel) {
    tx += rnd(-1, 1, random) * TENNIS_CPU_PROFILES[options.cpuLevel].noise * 0.5;
  }
  tx = clampTarget(tx);
  const solution = solveTennisShot(x0, y0, dir, angles, tx, spin);
  return {
    vx: solution.vx,
    vy: solution.vy,
    tx,
    spin,
    kind: type === 'hit' ? 'serve' : 'serve smash',
    netErr: false,
    solution,
  };
}

export interface TennisReturnOptions extends TennisShotOptions {
  /** The player was holding back, away from the net, as they hit. */
  back?: boolean;
}

export function computeTennisReturn(
  x0: number,
  y0: number,
  dir: CourtSide,
  type: TennisInput,
  options?: TennisReturnOptions,
): ComputedTennisShot {
  const random = options?.random ?? Math.random;
  const high = y0 < TENNIS_NET_TOP - 24;
  let kind: TennisShotKind;
  let tx: number;
  let angles: readonly number[];
  let spin: number;

  if (type === 'hit' && options?.back) {
    kind = 'lob';
    tx = NET_X + dir * rnd(290, 360, random);
    angles = [62, 56, 68, 50, 74];
    spin = -0.4;
  } else if (type === 'hit') {
    kind = 'hit';
    tx = NET_X + dir * rnd(170, 340, random);
    angles = y0 > GROUND_Y - 50 ? [26, 32, 20, 38, 44] : [22, 18, 27, 14, 32, 38];
    spin = 1;
  } else if (high) {
    kind = 'smash';
    tx = NET_X + dir * rnd(120, 300, random);
    angles = [-14, -9, -4, 1, 6, 12];
    spin = 0;
  } else {
    kind = 'drive';
    tx = NET_X + dir * rnd(230, 340, random);
    angles = [4, 8, 12, 0, 16, 20];
    spin = 0.3;
  }

  tx = clampTarget(tx);
  let netErr = false;
  if (options?.cpuLevel) {
    const cfg = TENNIS_CPU_PROFILES[options.cpuLevel];
    tx += rnd(-cfg.noise, cfg.noise, random);
    if (random() < cfg.big) {
      if (random() < 0.5) {
        tx += dir * rnd(110, 180, random);
      } else {
        netErr = true;
      }
    }
  }

  const solution = solveTennisShot(x0, y0, dir, angles, tx, spin);
  const scale = netErr ? 0.62 : 1;
  return {
    vx: solution.vx * scale,
    vy: solution.vy * scale,
    tx,
    spin,
    kind,
    netErr,
    solution,
  };
}

// ---- Scoring -----------------------------------------------------------------

export interface TennisScore {
  /** Games won. Only counted with tennis scoring. */
  games: [number, number];
  /**
   * Tennis scoring: points in the game being played, as a count (0, 1, 2, 3 for
   * 0, 15, 30, 40). Simple points: the points of the whole match.
   */
  points: [number, number];
}

const POINT_NAMES = ['0', '15', '30', '40'] as const;

export type TennisCall =
  | { type: 'deuce' }
  | { type: 'advantage'; player: PlayerIndex }
  | null;

export interface TennisPointLabels {
  labels: [string, string];
  call: TennisCall;
}

/** What each side's point pill reads: 0, 15, 30, 40, AD, or a plain number. */
export function tennisPointLabels(scoring: TennisScoring, points: readonly [number, number]): TennisPointLabels {
  if (scoring === 'points') {
    return { labels: [String(points[0]), String(points[1])], call: null };
  }
  const [a, b] = points;
  if (a >= 3 && b >= 3) {
    if (a === b) return { labels: ['40', '40'], call: { type: 'deuce' } };
    const leader: PlayerIndex = a > b ? 0 : 1;
    return {
      labels: leader === 0 ? ['AD', '40'] : ['40', 'AD'],
      call: { type: 'advantage', player: leader },
    };
  }
  return { labels: [POINT_NAMES[Math.min(a, 3)]!, POINT_NAMES[Math.min(b, 3)]!], call: null };
}

// ---- State -------------------------------------------------------------------

export interface TennisConfig {
  /** 1 player plays the computer; 2 players share the keyboard. */
  mode: GameMode;
  cpuLevel: CpuLevel;
  scoring: TennisScoring;
  raceToGames: RaceToGames;
  raceToPoints: RaceToPoints;
  surface: TennisSurface;
  youPlay: PlayAsSister;
  littleSisterName: string;
  bigSisterName: string;
}

export interface TennisCpuMemory {
  seen: number;
  react: number;
  target: number | null;
  willMiss: boolean;
  missOff: number;
  jumpPlan: boolean;
}

export interface TennisPlayer {
  index: PlayerIndex;
  side: CourtSide;
  human: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  face: CourtSide;
  onGround: boolean;
  swingT: number;
  swingType: TennisInput;
  /** The player was holding back when they pressed Hit: a lob. */
  swingBack: boolean;
  /** Seconds left in the racket motion on screen. */
  swingAnim: number;
  swingKind: SwingKind;
  leg: number;
  squash: number;
  happyT: number;
  sadT: number;
  blink: number;
  blinkT: number;
  role: SisterRole;
  cpu: TennisCpuMemory;
}

export interface TennisBallPoint {
  x: number;
  y: number;
}

export interface TennisBall extends TennisBallKinematics {
  lastHitter: PlayerIndex | null;
  hitId: number;
  /** True from a serve until it bounces: the receiver may not hit it yet. */
  serveLive: boolean;
  /** How long the ball has lain still on the floor. */
  restT: number;
  /** Spin angle for drawing. */
  rot: number;
  trail: TennisBallPoint[];
  kind: TennisShotKind | '';
}

/** A ring on the floor where the ball bounced. */
export interface BounceFx {
  x: number;
  age: number;
  life: number;
}

export interface TennisState {
  config: TennisConfig;
  players: [TennisPlayer, TennisPlayer];
  ball: TennisBall;
  score: TennisScore;
  /** Points played in the match, for alternating the server in simple points. */
  pointsPlayed: number;
  server: PlayerIndex;
  rally: number;
  bestRally: number;
  phase: MatchPhase;
  pointWinner: PlayerIndex | null;
  /** Set on the point that won a game, for the message. */
  gameWinner: PlayerIndex | null;
  why: PointReason;
  msgT: number;
  serveT: number;
  paused: boolean;
  fresh: boolean;
  banner: number;
  fx: HitFx[];
  bounceFx: BounceFx[];
}

export interface TennisMatchOverEvent {
  type: 'match_over';
  winner: PlayerIndex;
  /** True when a person won: always in 2 players, player 1 in 1 player. */
  humanWon: boolean;
  mode: GameMode;
  score: TennisScore;
  bestRally: number;
}

export type TennisEvent =
  | { type: 'serve'; kind: TennisShotKind; isHuman: boolean }
  | { type: 'hit'; kind: TennisShotKind; isHuman: boolean }
  | { type: 'bounce'; x: number }
  | { type: 'net' }
  | { type: 'cord' }
  | {
      type: 'point';
      winner: PlayerIndex;
      reason: PointReason;
      score: TennisScore;
      gameWon: boolean;
      rally: number;
      bestRally: number;
    }
  | TennisMatchOverEvent;

/** Only a person beating the computer counts toward the saved tennis wins. */
export function countsAsTennisWin(ev: TennisMatchOverEvent): boolean {
  return ev.mode === '1p' && ev.humanWon;
}

function makePlayer(index: PlayerIndex, side: CourtSide, human: boolean): TennisPlayer {
  return {
    index,
    side,
    human,
    x: NET_X + side * 290,
    y: GROUND_Y,
    vx: 0,
    vy: 0,
    face: (-side) as CourtSide,
    onGround: true,
    swingT: 0,
    swingType: 'hit',
    swingBack: false,
    swingAnim: 0,
    swingKind: 'swing',
    leg: 0,
    squash: 0,
    happyT: 0,
    sadT: 0,
    blink: 0,
    blinkT: 2,
    role: index === 0 ? 'little' : 'big',
    cpu: { seen: -1, react: 0, target: null, willMiss: false, missOff: 0, jumpPlan: false },
  };
}

export function getTennisPlayerName(state: TennisState, player: TennisPlayer): string {
  return player.role === 'little'
    ? state.config.littleSisterName || 'Pip'
    : state.config.bigSisterName || 'Taro';
}

export function applyTennisRoster(state: TennisState): void {
  const leftIsLittle = state.config.youPlay === 'little_sister';
  state.players[0].role = leftIsLittle ? 'little' : 'big';
  state.players[1].role = leftIsLittle ? 'big' : 'little';
  state.players[0].human = true;
  state.players[1].human = state.config.mode === '2p';
}

/** Where the ball rests while its server gets ready. */
function restingBall(p: TennisPlayer): { x: number; y: number } {
  return { x: p.x + p.face * 72, y: p.y - 100 };
}

export function setupTennisServe(state: TennisState): void {
  const sv = state.players[state.server];
  const rc = state.players[state.server === 0 ? 1 : 0];
  sv.x = NET_X + sv.side * 320;
  rc.x = NET_X + rc.side * 290;
  for (const p of state.players) {
    p.y = GROUND_Y;
    p.vx = 0;
    p.vy = 0;
    p.onGround = true;
    p.swingT = 0;
    p.swingAnim = 0;
    p.cpu.target = null;
  }
  const b = state.ball;
  const rest = restingBall(sv);
  b.x = rest.x;
  b.y = rest.y;
  b.vx = 0;
  b.vy = 0;
  b.spin = 0;
  b.net = false;
  b.bounces = 0;
  b.lastHitter = null;
  b.serveLive = false;
  b.restT = 0;
  b.trail = [];
  b.kind = '';
  state.phase = 'serve';
  state.serveT = 0;
  state.rally = 0;
}

export function createTennisState(config: TennisConfig, bestRally = 0): TennisState {
  const state: TennisState = {
    config: { ...config },
    players: [makePlayer(0, -1, true), makePlayer(1, 1, false)],
    ball: {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      spin: 0,
      net: false,
      bounces: 0,
      lastHitter: null,
      hitId: 0,
      serveLive: false,
      restT: 0,
      rot: 0,
      trail: [],
      kind: '',
    },
    score: { games: [0, 0], points: [0, 0] },
    pointsPlayed: 0,
    server: 0,
    rally: 0,
    bestRally: Math.max(0, Math.floor(bestRally)),
    phase: 'serve',
    pointWinner: null,
    gameWinner: null,
    why: '',
    msgT: 0,
    serveT: 0,
    paused: false,
    fresh: true,
    banner: 0,
    fx: [],
    bounceFx: [],
  };
  applyTennisRoster(state);
  setupTennisServe(state);
  return state;
}

export function startNewTennisMatch(state: TennisState, fresh = false): void {
  applyTennisRoster(state);
  state.score = { games: [0, 0], points: [0, 0] };
  state.pointsPlayed = 0;
  state.server = 0;
  state.paused = false;
  state.fresh = fresh;
  state.banner = fresh ? 0 : BANNER_SEC;
  state.pointWinner = null;
  state.gameWinner = null;
  state.why = '';
  state.msgT = 0;
  state.fx = [];
  state.bounceFx = [];
  for (const p of state.players) {
    p.happyT = 0;
    p.sadT = 0;
  }
  setupTennisServe(state);
}

/** Changes the settings. Returns true when the match had to start over. */
export function updateTennisConfig(state: TennisState, patch: Partial<TennisConfig>): boolean {
  const prev = state.config;
  state.config = { ...prev, ...patch };
  applyTennisRoster(state);
  const c = state.config;
  const needsReset =
    c.mode !== prev.mode ||
    c.scoring !== prev.scoring ||
    c.raceToGames !== prev.raceToGames ||
    c.raceToPoints !== prev.raceToPoints ||
    c.youPlay !== prev.youPlay;
  if (needsReset) startNewTennisMatch(state, true);
  return needsReset;
}

export function setTennisPaused(state: TennisState, paused: boolean): void {
  if (paused) {
    if (state.phase === 'rally' || state.phase === 'serve') state.paused = true;
  } else {
    state.paused = false;
  }
}

export function toggleTennisPaused(state: TennisState): boolean {
  if (state.phase === 'rally' || state.phase === 'serve' || state.paused) {
    state.paused = !state.paused;
  }
  return state.paused;
}

/** The racket's reach: a circle in front of the pup, moving up with a jump. */
export function getTennisHitCenter(p: TennisPlayer): { x: number; y: number; r: number } {
  return { x: p.x + p.face * 26, y: p.y - 70, r: 72 };
}

function startSwing(p: TennisPlayer, kind: SwingKind): void {
  p.swingKind = kind;
  p.swingAnim = swingSeconds(kind);
}

function jumpPlayer(p: TennisPlayer): void {
  if (p.onGround) {
    p.vy = JUMP_VY;
    p.onGround = false;
  }
}

/** The ball may be hit by this player right now. */
export function canHitTennisBall(state: TennisState, p: TennisPlayer): boolean {
  const b = state.ball;
  if (state.phase !== 'rally') return false;
  if (b.lastHitter === p.index || b.net) return false;
  if (Math.sign(b.x - NET_X) !== p.side) return false;
  // A serve has to bounce first, and a ball that bounced twice is dead.
  if (b.serveLive && b.bounces === 0) return false;
  return b.bounces < 2;
}

function launch(
  state: TennisState,
  p: TennisPlayer,
  shot: ComputedTennisShot,
  x: number,
  y: number,
): void {
  const b = state.ball;
  b.x = x;
  b.y = y;
  b.vx = shot.vx;
  b.vy = shot.vy;
  b.spin = shot.spin;
  b.net = false;
  b.bounces = 0;
  b.restT = 0;
  b.lastHitter = p.index;
  b.hitId++;
  b.trail = [];
  b.kind = shot.kind;
}

function performServe(
  state: TennisState,
  p: TennisPlayer,
  type: TennisInput,
  random: RandomSource,
  events: TennisEvent[],
): void {
  const dir = (-p.side) as CourtSide;
  const { x: hx, y: hy } = restingBall(p);
  const shot = computeTennisServe(hx, hy, dir, type, {
    cpuLevel: p.human ? undefined : state.config.cpuLevel,
    random,
  });
  launch(state, p, shot, hx, hy);
  state.ball.serveLive = true;
  state.rally = 1;
  state.phase = 'rally';
  state.fresh = false;
  startSwing(p, type === 'smash' ? 'slam' : 'swing');
  events.push({ type: 'serve', kind: shot.kind, isHuman: p.human });
}

function performHit(
  state: TennisState,
  p: TennisPlayer,
  type: TennisInput,
  back: boolean,
  random: RandomSource,
  events: TennisEvent[],
): void {
  const b = state.ball;
  const dir = (-p.side) as CourtSide;
  const shot = computeTennisReturn(b.x, b.y, dir, type, {
    back,
    cpuLevel: p.human ? undefined : state.config.cpuLevel,
    random,
  });
  const hx = b.x;
  const hy = b.y;
  launch(state, p, shot, hx, hy);
  b.serveLive = false;
  state.rally++;
  p.swingT = 0;
  startSwing(p, type === 'smash' ? 'slam' : 'swing');
  state.fx.push({ x: hx, y: hy, age: 0, life: 0.3 });
  events.push({ type: 'hit', kind: shot.kind, isHuman: p.human });
}

// ---- The computer player ------------------------------------------------------

function cpuHit(
  state: TennisState,
  p: TennisPlayer,
  random: RandomSource,
  events: TennisEvent[],
): void {
  const b = state.ball;
  const cfg = TENNIS_CPU_PROFILES[state.config.cpuLevel];
  const high = b.y < TENNIS_NET_TOP - 24;
  const opp = state.players[p.index === 0 ? 1 : 0];
  if (high && random() < cfg.smash) {
    performHit(state, p, 'smash', false, random, events);
  } else if (Math.abs(opp.x - NET_X) < 190 && random() < cfg.lob * 2) {
    performHit(state, p, 'hit', true, random, events);
  } else if (random() < cfg.lob * 0.4) {
    performHit(state, p, 'hit', true, random, events);
  } else {
    performHit(state, p, 'hit', false, random, events);
  }
}

function cpuTarget(state: TennisState, p: TennisPlayer): number {
  const b = state.ball;
  const base = NET_X + p.side * 290;
  if (state.phase === 'serve') {
    return state.players[state.server] === p ? p.x : base;
  }
  if (state.phase !== 'rally') return p.x;
  if (b.lastHitter === p.index) return base;

  const f = forecastTennisBall(b, 3);
  const onMySide = (x: number): boolean => Math.sign(x - NET_X) === p.side;

  // A ball whose first bounce is out is left alone, except by the easy computer.
  const landing = f.find((s) => s.bounced && s.bounces === 1 && b.bounces === 0);
  if (
    landing &&
    state.config.cpuLevel !== 'easy' &&
    onMySide(landing.x) &&
    (landing.x < LEFT_IN - 8 || landing.x > RIGHT_IN + 8)
  ) {
    return base;
  }

  // Wait for the ball after its bounce: the first point where it is on its way
  // down and low enough to reach.
  let ix: number | null = null;
  for (const s of f) {
    if (!onMySide(s.x)) continue;
    if (s.bounces >= 1 && s.vy >= 0 && s.y >= GROUND_Y - 130) {
      ix = s.x;
      break;
    }
  }
  const last = f.length > 0 ? f[f.length - 1]! : null;
  if (ix === null && last) ix = last.x;
  if (ix === null) return base;

  let tx = ix - p.face * 26;
  if (p.cpu.willMiss) tx += p.cpu.missOff;
  return tx;
}

function cpuThink(
  state: TennisState,
  p: TennisPlayer,
  dt: number,
  random: RandomSource,
): number {
  const c = p.cpu;
  const cfg = TENNIS_CPU_PROFILES[state.config.cpuLevel];
  const b = state.ball;

  if (state.phase === 'rally' && b.hitId !== c.seen) {
    c.seen = b.hitId;
    if (b.lastHitter !== p.index) {
      c.willMiss = random() < cfg.miss;
      c.missOff = rnd(70, 120, random) * (random() < 0.5 ? -1 : 1);
      c.jumpPlan = random() < cfg.jump;
      c.react = cfg.react;
    }
  }

  c.react -= dt;
  if (c.react <= 0) {
    c.react = cfg.react * 0.5 + 0.04;
    c.target = cpuTarget(state, p);
  }

  if (
    state.phase === 'rally' &&
    b.lastHitter !== p.index &&
    p.onGround &&
    c.jumpPlan &&
    !c.willMiss
  ) {
    const hx = p.x + p.face * 26;
    for (const s of forecastTennisBall(b, 0.5)) {
      if (s.t < 0.15) continue;
      if (s.t > 0.36) break;
      if (
        Math.sign(s.x - NET_X) === p.side &&
        Math.abs(s.x - hx) < 40 &&
        s.y < GROUND_Y - 150 &&
        s.y > GROUND_Y - 240
      ) {
        jumpPlayer(p);
        c.jumpPlan = false;
        break;
      }
    }
  }

  if (state.phase !== 'rally' && state.phase !== 'serve') return 0;
  if (c.target === null) return 0;
  const dx = c.target - p.x;
  if (Math.abs(dx) < 5) return 0;
  return Math.sign(dx) * cfg.speed * (Math.abs(dx) < 20 ? 0.5 : 1);
}

// ---- Stepping ----------------------------------------------------------------

const NO_INPUT: TennisInputState = { left: false, right: false };

function inputFor(keys: TennisInputs, index: PlayerIndex): TennisInputState {
  if (Array.isArray(keys)) {
    const pair = keys as readonly [TennisInputState, TennisInputState];
    return pair[index] ?? NO_INPUT;
  }
  return index === 0 ? (keys as TennisInputState) : NO_INPUT;
}

function updatePlayer(
  state: TennisState,
  p: TennisPlayer,
  dt: number,
  keys: TennisInputState,
  random: RandomSource,
): void {
  let mv = p.human ? (keys.right ? 1 : 0) - (keys.left ? 1 : 0) : cpuThink(state, p, dt, random);
  if (state.phase === 'serve' && state.players[state.server] === p) mv = 0;
  if (state.phase === 'point' || state.phase === 'over') mv = 0;
  p.vx = mv * PLAYER_SPEED;
  p.x += p.vx * dt;

  if (!p.onGround) {
    p.vy += PLAYER_GRAVITY * dt;
    p.y += p.vy * dt;
    if (p.y >= GROUND_Y) {
      p.y = GROUND_Y;
      p.vy = 0;
      p.onGround = true;
      p.squash = 1;
    }
  }

  const lo = p.side < 0 ? LEFT_IN - 24 : NET_X + 30;
  const hi = p.side < 0 ? NET_X - 30 : RIGHT_IN + 24;
  p.x = clamp(p.x, lo, hi);

  if (p.onGround && Math.abs(p.vx) > 1) p.leg += dt * Math.abs(p.vx) * 0.055;
  p.squash = Math.max(0, p.squash - dt * 6);
  p.swingT = Math.max(0, p.swingT - dt);
  p.swingAnim = Math.max(0, p.swingAnim - dt);
  p.happyT = Math.max(0, p.happyT - dt);
  p.sadT = Math.max(0, p.sadT - dt);

  p.blinkT -= dt;
  if (p.blinkT <= 0) {
    p.blink = 0.12;
    p.blinkT = rnd(2, 4.5, random);
  }
  p.blink = Math.max(0, p.blink - dt);
}

/** Who a point goes to and why, with the game and match bookkeeping. */
export function awardTennisPoint(
  state: TennisState,
  winner: PlayerIndex,
  reason: PointReason,
  events: TennisEvent[],
): void {
  const loser: PlayerIndex = winner === 0 ? 1 : 0;
  const score = state.score;
  score.points[winner]++;
  state.pointsPlayed++;
  state.bestRally = Math.max(state.bestRally, state.rally);
  state.phase = 'point';
  state.msgT = POINT_PAUSE_SEC;
  state.pointWinner = winner;
  state.why = reason;
  state.gameWinner = null;

  let gameWon = false;
  if (state.config.scoring === 'tennis') {
    const w = score.points[winner];
    const l = score.points[loser];
    if (w >= 4 && w - l >= 2) {
      gameWon = true;
      score.games[winner]++;
      score.points = [0, 0];
      state.gameWinner = winner;
      state.server = state.server === 0 ? 1 : 0;
    }
  } else {
    state.server = tennisPointsServer(state.pointsPlayed);
  }

  state.players[winner].happyT = POINT_PAUSE_SEC;
  state.players[loser].sadT = POINT_PAUSE_SEC;
  events.push({
    type: 'point',
    winner,
    reason,
    score: { games: [score.games[0], score.games[1]], points: [score.points[0], score.points[1]] },
    gameWon,
    rally: state.rally,
    bestRally: state.bestRally,
  });
}

/** In simple points the serve changes hands every 2 points, starting with player 1. */
export function tennisPointsServer(pointsPlayed: number): PlayerIndex {
  return Math.floor(pointsPlayed / 2) % 2 === 0 ? 0 : 1;
}

function failRally(
  state: TennisState,
  loser: PlayerIndex,
  reason: PointReason,
  events: TennisEvent[],
): void {
  awardTennisPoint(state, loser === 0 ? 1 : 0, reason, events);
}

function handleBounce(state: TennisState, events: TennisEvent[]): void {
  const b = state.ball;
  state.bounceFx.push({ x: b.x, age: 0, life: 0.5 });
  events.push({ type: 'bounce', x: b.x });
  if (b.lastHitter === null) return;
  const hitter = state.players[b.lastHitter];
  const receiver = b.lastHitter === 0 ? 1 : 0;

  if (b.bounces === 1) {
    const landSide: CourtSide = b.x < NET_X ? -1 : 1;
    const inBounds = b.x >= LEFT_IN && b.x <= RIGHT_IN;
    if (landSide === hitter.side) {
      failRally(state, hitter.index, b.serveLive ? 'serve' : 'net', events);
    } else if (!inBounds) {
      failRally(state, hitter.index, b.serveLive ? 'serve' : 'out', events);
    } else {
      b.serveLive = false;
    }
  } else {
    failRally(state, receiver, 'bounce', events);
  }
}

/**
 * Runs one key press for one player. Player 1 is the pup on the left. In 2
 * players, pass the player's own index; `keys` may be one player's input or both.
 */
export function triggerTennisAction(
  state: TennisState,
  action: TennisAction,
  keys: TennisInputs,
  random: RandomSource = Math.random,
  playerIndex: PlayerIndex = 0,
): TennisEvent[] {
  const events: TennisEvent[] = [];
  const actor = state.players[playerIndex];
  if (!actor.human) return events;
  const isShot = action === 'hit' || action === 'smash';

  if (state.paused) {
    state.paused = false;
    return events;
  }
  if (state.phase === 'over') {
    if (isShot) startNewTennisMatch(state, false);
    return events;
  }
  if (state.phase === 'serve') {
    if (state.server === playerIndex && isShot) {
      performServe(state, actor, action, random, events);
    } else if (action === 'jump') {
      jumpPlayer(actor);
    }
    return events;
  }
  if (state.phase !== 'rally') return events;

  if (action === 'jump') {
    jumpPlayer(actor);
    return events;
  }

  const input = inputFor(keys, playerIndex);
  // Holding back, away from the net, turns a Hit into a lob.
  const back = actor.side < 0 ? input.left : input.right;
  actor.swingT = SWING_WINDOW_SEC;
  actor.swingType = action;
  actor.swingBack = back;
  startSwing(actor, action === 'smash' ? 'slam' : 'swing');
  return events;
}

export function stepTennis(
  state: TennisState,
  dt: number,
  keys: TennisInputs,
  random: RandomSource = Math.random,
): TennisEvent[] {
  const events: TennisEvent[] = [];

  for (const fx of state.fx) fx.age += dt;
  state.fx = state.fx.filter((f) => f.age < f.life);
  for (const ring of state.bounceFx) ring.age += dt;
  state.bounceFx = state.bounceFx.filter((r) => r.age < r.life);
  state.banner = Math.max(0, state.banner - dt);

  if (state.paused) return events;

  for (const p of state.players) updatePlayer(state, p, dt, inputFor(keys, p.index), random);

  const b = state.ball;
  if (state.phase === 'serve') {
    const sv = state.players[state.server];
    const rest = restingBall(sv);
    b.x = rest.x;
    b.y = rest.y;
    b.vx = 0;
    b.vy = 0;
    if (!sv.human) {
      state.serveT += dt;
      if (state.serveT > CPU_SERVE_DELAY_SEC) {
        performServe(state, sv, random() < 0.7 ? 'hit' : 'smash', random, events);
      }
    }
  } else if (state.phase === 'rally') {
    const r = stepTennisBall(b, dt);
    b.rot += b.vx * 0.02 * dt * (b.spin < 0 ? -1 : 1);
    if (r.cord) events.push({ type: 'cord' });
    if (r.net) {
      events.push({ type: 'net' });
      if (b.lastHitter !== null) {
        failRally(state, b.lastHitter, b.serveLive ? 'serve' : 'net', events);
      }
    }
    if (state.phase === 'rally' && r.bounced) handleBounce(state, events);

    if (Math.hypot(b.vx, b.vy) > 700) {
      b.trail.push({ x: b.x, y: b.y });
      if (b.trail.length > 9) b.trail.shift();
    } else if (b.trail.length > 0) {
      b.trail.shift();
    }

    for (const p of state.players) {
      if (state.phase !== 'rally') break;
      if (!canHitTennisBall(state, p)) continue;
      const c = getTennisHitCenter(p);
      if (Math.hypot(b.x - c.x, b.y - c.y) > c.r) continue;
      if (p.human) {
        if (p.swingT > 0) performHit(state, p, p.swingType, p.swingBack, random, events);
      } else if (!p.cpu.willMiss) {
        cpuHit(state, p, random, events);
      }
    }

    if (state.phase === 'rally' && b.lastHitter !== null) {
      const onFloor = b.bounces >= 1 && b.y >= GROUND_Y - BALL_RADIUS - 0.5 && Math.abs(b.vy) < 1;
      b.restT = onFloor ? b.restT + dt : 0;
      const gone = b.x < -60 || b.x > 960;
      if (gone || b.restT > ROLL_DEAD_SEC) {
        if (b.bounces === 0) {
          failRally(state, b.lastHitter, b.serveLive ? 'serve' : 'out', events);
        } else {
          failRally(state, b.lastHitter === 0 ? 1 : 0, 'bounce', events);
        }
      }
    }
  } else {
    // The ball keeps falling and rolling while the point is shown.
    stepTennisBall(b, dt);
    b.rot += b.vx * 0.02 * dt;
    if (state.phase === 'point') {
      state.msgT -= dt;
      if (state.msgT <= 0) endPointPause(state, events);
    }
  }

  return events;
}

function endPointPause(state: TennisState, events: TennisEvent[]): void {
  const c = state.config;
  const s = state.score;
  const over =
    c.scoring === 'tennis'
      ? s.games[0] >= c.raceToGames || s.games[1] >= c.raceToGames
      : s.points[0] >= c.raceToPoints || s.points[1] >= c.raceToPoints;
  if (!over) {
    setupTennisServe(state);
    return;
  }
  state.phase = 'over';
  const a = c.scoring === 'tennis' ? s.games[0] : s.points[0];
  const bScore = c.scoring === 'tennis' ? s.games[1] : s.points[1];
  const winner: PlayerIndex = a > bScore ? 0 : 1;
  state.players[winner].happyT = 99;
  state.players[winner === 0 ? 1 : 0].sadT = 0;
  events.push({
    type: 'match_over',
    winner,
    humanWon: c.mode === '2p' || winner === 0,
    mode: c.mode,
    score: { games: [s.games[0], s.games[1]], points: [s.points[0], s.points[1]] },
    bestRally: state.bestRally,
  });
}
