import {
  swingSeconds,
  type CourtSide,
  type MatchPhase,
  type PlayerIndex,
  type PointReason,
  type SisterRole,
  type SwingKind,
} from './court.js';
import type {
  CpuLevel,
  GameMode,
  PlayAsSister,
  RaceToPoints,
  RandomSource,
} from './types.js';


export const COURT_WIDTH = 900;
export const COURT_HEIGHT = 380;
export const GROUND_Y = 330;
export const NET_X = 450;
export const NET_TOP = 232;
export const LEFT_IN = 60;
export const RIGHT_IN = 840;

export const SHUTTLE_GRAVITY = 800;
export const SHUTTLE_DRAG = 0.0018;
export const PLAYER_SPEED = 340;
export const PHYSICS_STEP = 1 / 120;

export const JUMP_VY = -560;
export const PLAYER_GRAVITY = 1700;
export const DIVE_SPEED = 620;
export const DIVE_RECOVER_SEC = 0.36;
export const DEFAULT_DIVE_DIST = 160;
export const SWING_WINDOW_SEC = 0.22;
export const POINT_PAUSE_SEC = 1.5;
export const CPU_SERVE_DELAY_SEC = 1.0;
export const BANNER_SEC = 1.3;

export type PlayerMode = 'ready' | 'dive' | 'recover';
export type ShotInput = 'clear' | 'drop' | 'smash';
export type ShotKind =
  | 'serve clear'
  | 'serve drop'
  | 'serve smash'
  | 'clear'
  | 'drop'
  | 'smash'
  | 'drive'
  | 'lift';
export type GameAction = 'jump' | 'dive' | ShotInput;

export interface CpuProfile {
  speed: number;
  react: number;
  miss: number;
  noise: number;
  big: number;
  smash: number;
  jump: number;
  dive: number;
}

export const CPU_PROFILES: Record<CpuLevel, CpuProfile> = {
  easy: {
    speed: 0.72,
    react: 0.3,
    miss: 0.12,
    noise: 70,
    big: 0.08,
    smash: 0.1,
    jump: 0,
    dive: 0.2,
  },
  normal: {
    speed: 0.9,
    react: 0.15,
    miss: 0.05,
    noise: 40,
    big: 0.04,
    smash: 0.3,
    jump: 0.35,
    dive: 0.6,
  },
  hard: {
    speed: 1.0,
    react: 0.08,
    miss: 0.02,
    noise: 22,
    big: 0.015,
    smash: 0.55,
    jump: 0.75,
    dive: 0.9,
  },
};

export interface ShuttlePoint {
  x: number;
  y: number;
}

export interface ShuttleKinematics {
  x: number;
  y: number;
  vx: number;
  vy: number;
  net: boolean;
}

export interface ShuttleState extends ShuttleKinematics {
  lastHitter: PlayerIndex | null;
  hitId: number;
  trail: ShuttlePoint[];
  kind: ShotKind | '';
}

export interface LandingResult {
  x: number;
  net: boolean;
  top: number;
}

export interface ShotSolution extends LandingResult {
  vx: number;
  vy: number;
}

export interface ForecastPoint {
  x: number;
  y: number;
  vy: number;
  t: number;
  landed?: boolean;
}

export interface CpuMemory {
  seen: number;
  react: number;
  target: number | null;
  willMiss: boolean;
  missOff: number;
  jumpPlan: boolean;
  canDive: boolean;
}

export interface BadmintonPlayer {
  index: PlayerIndex;
  side: CourtSide;
  human: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  face: CourtSide;
  onGround: boolean;
  mode: PlayerMode;
  modeT: number;
  diveDir: CourtSide;
  swingT: number;
  swingType: ShotInput;
  /** Seconds left in the racket motion on screen. */
  swingAnim: number;
  /** Which motion swingAnim is playing, so the art never has to guess. */
  swingKind: SwingKind;
  leg: number;
  squash: number;
  happyT: number;
  sadT: number;
  blink: number;
  blinkT: number;
  role: SisterRole;
  cpu: CpuMemory;
}

export interface HitFx {
  x: number;
  y: number;
  age: number;
  life: number;
}

export interface BadmintonInputState {
  left: boolean;
  right: boolean;
}

export interface BadmintonConfig {
  /** 1 player plays the computer; 2 players share the keyboard. */
  mode: GameMode;
  cpuLevel: CpuLevel;
  raceToPoints: RaceToPoints;
  youPlay: PlayAsSister;
  littleSisterName: string;
  bigSisterName: string;
}

/** A config from before 2-player mode has no mode and plays as 1 player. */
export type BadmintonConfigInput = Omit<BadmintonConfig, 'mode'> & { mode?: GameMode };

/** Input for one player, or one entry per player when two people play. */
export type BadmintonInputs = BadmintonInputState | readonly [BadmintonInputState, BadmintonInputState];

export interface BadmintonState {
  config: BadmintonConfig;
  players: [BadmintonPlayer, BadmintonPlayer];
  shuttle: ShuttleState;
  score: [number, number];
  server: PlayerIndex;
  rally: number;
  bestRally: number;
  phase: MatchPhase;
  /** Who won the last point, shown while the phase is 'point'. */
  pointWinner: PlayerIndex | null;
  why: PointReason;
  msgT: number;
  serveT: number;
  paused: boolean;
  fresh: boolean;
  banner: number;
  fx: HitFx[];
}

export type BadmintonEvent =
  | { type: 'serve'; kind: ShotKind; isHuman: boolean }
  | { type: 'hit'; kind: ShotKind; isHuman: boolean }
  | { type: 'net' }
  | {
      type: 'point';
      winner: PlayerIndex;
      reason: PointReason;
      score: [number, number];
      rally: number;
      bestRally: number;
    }
  | MatchOverEvent;

export interface MatchOverEvent {
  type: 'match_over';
  winner: PlayerIndex;
  /** True when a person won: always in 2 players, player 1 in 1 player. */
  humanWon: boolean;
  mode: GameMode;
  score: [number, number];
  bestRally: number;
}

/**
 * Only a person beating the computer counts toward the saved win total. A
 * 2-player match still counts its best rally, but nobody beat the computer.
 */
export function countsAsComputerWin(ev: MatchOverEvent): boolean {
  return ev.mode === '1p' && ev.humanWon;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function rnd(min: number, max: number, random: RandomSource): number {
  return min + random() * (max - min);
}

export function stepShuttle(s: ShuttleKinematics, dt: number): boolean {
  const sp = Math.hypot(s.vx, s.vy);
  s.vx += -SHUTTLE_DRAG * sp * s.vx * dt;
  s.vy += (SHUTTLE_GRAVITY - SHUTTLE_DRAG * sp * s.vy) * dt;
  const px = s.x;
  s.x += s.vx * dt;
  s.y += s.vy * dt;

  if (!s.net && px !== s.x && (px - NET_X) * (s.x - NET_X) <= 0 && s.y > NET_TOP) {
    s.net = true;
    const sideSign = px < NET_X ? -1 : 1;
    s.x = NET_X + sideSign * 3;
    s.vx = -s.vx * 0.12;
    s.vy = Math.abs(s.vy) * 0.2;
    return true;
  }
  return false;
}

export function simulateShuttleLanding(
  x0: number,
  y0: number,
  vx: number,
  vy: number,
): LandingResult {
  const s: ShuttleKinematics = { x: x0, y: y0, vx, vy, net: false };
  let top = y0;
  for (let i = 0; i < 900; i++) {
    stepShuttle(s, PHYSICS_STEP);
    if (s.y < top) top = s.y;
    if (s.y >= GROUND_Y) break;
  }
  return { x: s.x, net: s.net, top };
}

export function solveAngle(
  x0: number,
  y0: number,
  dir: CourtSide,
  deg: number,
  tx: number,
): ShotSolution {
  const a = (deg * Math.PI) / 180;
  const ca = Math.cos(a);
  const sa = Math.sin(a);
  let lo = 60;
  let hi = 2300;

  for (let i = 0; i < 22; i++) {
    const mid = (lo + hi) / 2;
    const res = simulateShuttleLanding(x0, y0, dir * mid * ca, -mid * sa);
    if (res.net) {
      lo = mid;
      continue;
    }
    if ((res.x - tx) * dir > 0) {
      hi = mid;
    } else {
      lo = mid;
    }
  }
  const s = (lo + hi) / 2;
  const r = simulateShuttleLanding(x0, y0, dir * s * ca, -s * sa);
  return { vx: dir * s * ca, vy: -s * sa, x: r.x, net: r.net, top: r.top };
}

export function solveShot(
  x0: number,
  y0: number,
  dir: CourtSide,
  angles: readonly number[],
  tx: number,
): ShotSolution {
  let best: ShotSolution | null = null;
  let bestScore = Number.POSITIVE_INFINITY;

  for (const deg of angles) {
    const r = solveAngle(x0, y0, dir, deg, tx);
    const sc = (r.net ? 10000 : 0) + Math.abs(r.x - tx) + (r.top < -150 ? 400 : 0);
    if (sc < bestScore) {
      bestScore = sc;
      best = r;
    }
    if (sc < 30) break;
  }

  return best ?? solveAngle(x0, y0, dir, angles[0] ?? 45, tx);
}

export function forecastShuttle(
  sh: ShuttleKinematics,
  durationSec: number,
): ForecastPoint[] {
  const s: ShuttleKinematics = {
    x: sh.x,
    y: sh.y,
    vx: sh.vx,
    vy: sh.vy,
    net: sh.net,
  };
  const out: ForecastPoint[] = [];
  let t = 0;
  while (t < durationSec) {
    stepShuttle(s, 1 / 60);
    t += 1 / 60;
    const pt: ForecastPoint = { x: s.x, y: s.y, vy: s.vy, t };
    if (s.y >= GROUND_Y) {
      pt.landed = true;
      out.push(pt);
      break;
    }
    out.push(pt);
  }
  return out;
}

export interface ServeShotOptions {
  cpuLevel?: CpuLevel;
  random?: RandomSource;
}

export interface ComputedServeShot {
  vx: number;
  vy: number;
  tx: number;
  kind: ShotKind;
  solution: ShotSolution;
}

export function computeServeShot(
  x0: number,
  y0: number,
  dir: CourtSide,
  type: ShotInput,
  options?: ServeShotOptions,
): ComputedServeShot {
  const random = options?.random ?? Math.random;
  let tx: number;
  let angles: readonly number[];

  if (type === 'clear') {
    tx = dir > 0 ? RIGHT_IN - 55 : LEFT_IN + 55;
    angles = [52, 46, 58, 40];
  } else if (type === 'drop') {
    tx = NET_X + dir * rnd(80, 120, random);
    angles = [35, 42, 28, 50];
  } else {
    tx = NET_X + dir * rnd(230, 300, random);
    angles = [20, 26, 14, 32];
  }

  if (options?.cpuLevel) {
    const noise = CPU_PROFILES[options.cpuLevel].noise;
    tx += rnd(-noise, noise, random) * 0.5;
  }

  const solution = solveShot(x0, y0, dir, angles, tx);
  const kind: ShotKind =
    type === 'clear' ? 'serve clear' : type === 'drop' ? 'serve drop' : 'serve smash';

  return {
    vx: solution.vx,
    vy: solution.vy,
    tx,
    kind,
    solution,
  };
}

export interface ReturnShotOptions {
  isDive?: boolean;
  cpuLevel?: CpuLevel;
  random?: RandomSource;
}

export interface ComputedReturnShot {
  vx: number;
  vy: number;
  tx: number;
  kind: ShotKind;
  netErr: boolean;
  solution: ShotSolution;
}

export function computeReturnShot(
  x0: number,
  y0: number,
  dir: CourtSide,
  type: ShotInput,
  options?: ReturnShotOptions,
): ComputedReturnShot {
  const random = options?.random ?? Math.random;
  const high = y0 < NET_TOP - 12;
  let kind: ShotKind = options?.isDive ? 'lift' : type;
  let tx: number;
  let angles: readonly number[];

  if (kind === 'clear') {
    tx = (dir > 0 ? RIGHT_IN - 45 : LEFT_IN + 45) - dir * rnd(-10, 15, random);
    angles = [45, 40, 50, 36, 55, 60];
  } else if (kind === 'drop') {
    tx = NET_X + dir * rnd(70, 115, random);
    angles = high ? [2, 8, 15, 24, 34] : [42, 50, 34, 58];
  } else if (kind === 'smash') {
    if (high) {
      tx = NET_X + dir * rnd(160, 300, random);
      angles = [-16, -11, -7, -3, 2];
    } else {
      kind = 'drive';
      tx = NET_X + dir * rnd(230, 320, random);
      angles = [10, 14, 18, 6, 24];
    }
  } else {
    kind = 'lift';
    tx = NET_X + dir * rnd(200, 300, random);
    angles = [62, 55, 70, 48];
  }

  let netErr = false;
  if (options?.cpuLevel) {
    const cfg = CPU_PROFILES[options.cpuLevel];
    tx += rnd(-cfg.noise, cfg.noise, random);
    if (random() < cfg.big) {
      if (random() < 0.5) {
        tx += dir * rnd(120, 200, random);
      } else {
        netErr = true;
      }
    }
  }

  const solution = solveShot(x0, y0, dir, angles, tx);
  const scale = netErr ? 0.74 : 1;

  return {
    vx: solution.vx * scale,
    vy: solution.vy * scale,
    tx,
    kind,
    netErr,
    solution,
  };
}

function makePlayer(index: PlayerIndex, side: CourtSide, human: boolean): BadmintonPlayer {
  return {
    index,
    side,
    human,
    x: NET_X + side * 230,
    y: GROUND_Y,
    vx: 0,
    vy: 0,
    face: (-side) as CourtSide,
    onGround: true,
    mode: 'ready',
    modeT: 0,
    diveDir: (-side) as CourtSide,
    swingT: 0,
    swingType: 'clear',
    swingAnim: 0,
    swingKind: 'swing',
    leg: 0,
    squash: 0,
    happyT: 0,
    sadT: 0,
    blink: 0,
    blinkT: 2,
    role: index === 0 ? 'little' : 'big',
    cpu: {
      seen: -1,
      react: 0,
      target: null,
      willMiss: false,
      missOff: 0,
      jumpPlan: false,
      canDive: false,
    },
  };
}

export function getPlayerName(state: BadmintonState, player: BadmintonPlayer): string {
  return player.role === 'little'
    ? state.config.littleSisterName || 'Pip'
    : state.config.bigSisterName || 'Taro';
}

export function applyRoster(state: BadmintonState): void {
  const leftIsLittle = state.config.youPlay === 'little_sister';
  state.players[0].role = leftIsLittle ? 'little' : 'big';
  state.players[1].role = leftIsLittle ? 'big' : 'little';
  state.players[0].human = true;
  state.players[1].human = state.config.mode === '2p';
}

export function setupServe(state: BadmintonState): void {
  const sv = state.players[state.server];
  const rc = state.players[state.server === 0 ? 1 : 0];
  sv.x = NET_X + sv.side * 270;
  rc.x = NET_X + rc.side * 230;

  for (const p of state.players) {
    p.y = GROUND_Y;
    p.vx = 0;
    p.vy = 0;
    p.onGround = true;
    p.mode = 'ready';
    p.modeT = 0;
    p.swingT = 0;
    p.swingAnim = 0;
    p.cpu.target = null;
  }

  const sh = state.shuttle;
  sh.x = sv.x + sv.face * 42;
  sh.y = sv.y - 40;
  sh.vx = 0;
  sh.vy = 0;
  sh.net = false;
  sh.lastHitter = null;
  sh.trail = [];
  sh.kind = '';

  state.phase = 'serve';
  state.serveT = 0;
  state.rally = 0;
}

export function createBadmintonState(
  config: BadmintonConfigInput,
  bestRally = 0,
): BadmintonState {
  const state: BadmintonState = {
    config: { ...config, mode: config.mode ?? '1p' },
    players: [makePlayer(0, -1, true), makePlayer(1, 1, false)],
    shuttle: {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      net: false,
      lastHitter: null,
      hitId: 0,
      trail: [],
      kind: '',
    },
    score: [0, 0],
    server: 0,
    rally: 0,
    bestRally: Math.max(0, Math.floor(bestRally)),
    phase: 'serve',
    pointWinner: null,
    why: '',
    msgT: 0,
    serveT: 0,
    paused: false,
    fresh: true,
    banner: 0,
    fx: [],
  };
  applyRoster(state);
  setupServe(state);
  return state;
}

export function startNewMatch(state: BadmintonState, fresh = false): void {
  applyRoster(state);
  state.score = [0, 0];
  state.server = 0;
  state.paused = false;
  state.fresh = fresh;
  state.banner = fresh ? 0 : BANNER_SEC;
  state.pointWinner = null;
  state.why = '';
  state.msgT = 0;
  state.fx = [];
  for (const p of state.players) {
    p.happyT = 0;
    p.sadT = 0;
  }
  setupServe(state);
}

export function updateBadmintonConfig(
  state: BadmintonState,
  patch: Partial<BadmintonConfig>,
): boolean {
  const prevRace = state.config.raceToPoints;
  const prevPlay = state.config.youPlay;
  const prevMode = state.config.mode;
  state.config = { ...state.config, ...patch };
  applyRoster(state);
  const needsReset =
    state.config.raceToPoints !== prevRace ||
    state.config.youPlay !== prevPlay ||
    state.config.mode !== prevMode;
  if (needsReset) {
    startNewMatch(state, true);
  }
  return needsReset;
}

export function setBadmintonPaused(state: BadmintonState, paused: boolean): void {
  if (paused) {
    if (state.phase === 'rally' || state.phase === 'serve') {
      state.paused = true;
    }
  } else {
    state.paused = false;
  }
}

export function toggleBadmintonPaused(state: BadmintonState): boolean {
  if (state.phase === 'rally' || state.phase === 'serve' || state.paused) {
    state.paused = !state.paused;
  }
  return state.paused;
}

export function getHitCenter(p: BadmintonPlayer): { x: number; y: number; r: number } {
  if (p.mode === 'dive') {
    return { x: p.x + p.diveDir * 50, y: p.y - 36, r: 74 };
  }
  return { x: p.x + p.face * 24, y: p.y - 92, r: p.human ? 68 : 64 };
}

function jumpPlayer(p: BadmintonPlayer): void {
  if (p.onGround && p.mode === 'ready') {
    p.vy = JUMP_VY;
    p.onGround = false;
  }
}

function divePlayer(
  state: BadmintonState,
  p: BadmintonPlayer,
  dir: CourtSide,
  dist = DEFAULT_DIVE_DIST,
): void {
  if (p.onGround && p.mode === 'ready' && state.phase === 'rally') {
    p.mode = 'dive';
    p.modeT = dist / DIVE_SPEED;
    p.diveDir = dir;
  }
}

/** Starts a racket motion, unless the same kind is already playing out. */
function startSwing(p: BadmintonPlayer, kind: SwingKind): void {
  if (p.swingAnim > 0 && p.swingKind === kind) return;
  p.swingKind = kind;
  p.swingAnim = swingSeconds(kind);
}

function performServe(
  state: BadmintonState,
  p: BadmintonPlayer,
  type: ShotInput,
  random: RandomSource,
  events: BadmintonEvent[],
): void {
  const dir = (-p.side) as CourtSide;
  const hx = p.x + p.face * 42;
  const hy = p.y - 40;
  const shot = computeServeShot(hx, hy, dir, type, {
    cpuLevel: p.human ? undefined : state.config.cpuLevel,
    random,
  });
  const sh = state.shuttle;
  sh.x = hx;
  sh.y = hy;
  sh.vx = shot.vx;
  sh.vy = shot.vy;
  sh.net = false;
  sh.lastHitter = p.index;
  sh.hitId++;
  sh.trail = [];
  sh.kind = shot.kind;

  state.rally = 1;
  state.phase = 'rally';
  state.fresh = false;
  startSwing(p, 'swing');

  events.push({ type: 'serve', kind: shot.kind, isHuman: p.human });
}

function performHit(
  state: BadmintonState,
  p: BadmintonPlayer,
  type: ShotInput,
  random: RandomSource,
  events: BadmintonEvent[],
): void {
  const sh = state.shuttle;
  const dir = (-p.side) as CourtSide;
  const shot = computeReturnShot(sh.x, sh.y, dir, type, {
    isDive: p.mode === 'dive',
    cpuLevel: p.human ? undefined : state.config.cpuLevel,
    random,
  });

  sh.vx = shot.vx;
  sh.vy = shot.vy;
  sh.net = false;
  sh.lastHitter = p.index;
  sh.hitId++;
  sh.trail = [];
  sh.kind = shot.kind;

  state.rally++;
  p.swingT = 0;
  startSwing(p, type === 'smash' ? 'slam' : 'swing');
  state.fx.push({ x: sh.x, y: sh.y, age: 0, life: 0.3 });

  events.push({ type: 'hit', kind: shot.kind, isHuman: p.human });
}

function cpuHit(
  state: BadmintonState,
  p: BadmintonPlayer,
  random: RandomSource,
  events: BadmintonEvent[],
): void {
  const sh = state.shuttle;
  const cfg = CPU_PROFILES[state.config.cpuLevel];
  const high = sh.y < NET_TOP - 12;
  const opp = state.players[p.index === 0 ? 1 : 0];
  let type: ShotInput;

  if (high && random() < cfg.smash) {
    type = 'smash';
  } else {
    const deep = Math.abs(opp.x - NET_X) > 230;
    type = deep
      ? random() < 0.5
        ? 'drop'
        : 'clear'
      : random() < 0.7
        ? 'clear'
        : 'drop';
  }
  performHit(state, p, type, random, events);
}

function cpuTarget(state: BadmintonState, p: BadmintonPlayer): number {
  const sh = state.shuttle;
  const base = NET_X + p.side * 215;

  if (state.phase === 'serve') {
    return state.players[state.server] === p ? p.x : base + p.side * 15;
  }
  if (state.phase !== 'rally') {
    return p.x;
  }
  if (sh.lastHitter === p.index) {
    return base;
  }

  const f = forecastShuttle(sh, 3);
  let ix: number | null = null;
  for (const s of f) {
    if (Math.sign(s.x - NET_X) !== p.side) continue;
    if (s.vy > 0 && s.y >= GROUND_Y - 104) {
      ix = s.x;
      break;
    }
  }
  const last = f.length > 0 ? f[f.length - 1]! : null;
  if (ix === null && last) ix = last.x;
  if (ix === null) return base;

  if (
    last &&
    last.landed &&
    state.config.cpuLevel !== 'easy' &&
    Math.sign(last.x - NET_X) === p.side &&
    (last.x < LEFT_IN - 12 || last.x > RIGHT_IN + 12)
  ) {
    return base;
  }

  let tx = ix - p.face * 24;
  if (p.cpu.willMiss) tx += p.cpu.missOff;
  return tx;
}

function cpuThink(
  state: BadmintonState,
  p: BadmintonPlayer,
  dt: number,
  random: RandomSource,
): number {
  const c = p.cpu;
  const cfg = CPU_PROFILES[state.config.cpuLevel];
  const sh = state.shuttle;

  if (state.phase === 'rally' && sh.hitId !== c.seen) {
    c.seen = sh.hitId;
    if (sh.lastHitter !== p.index) {
      c.willMiss = random() < cfg.miss;
      c.missOff = rnd(70, 120, random) * (random() < 0.5 ? -1 : 1);
      c.jumpPlan = random() < cfg.jump;
      c.canDive = random() < cfg.dive;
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
    sh.lastHitter !== p.index &&
    p.mode === 'ready' &&
    p.onGround &&
    !c.willMiss
  ) {
    const hx = p.x + p.face * 24;
    if (c.jumpPlan) {
      const f = forecastShuttle(sh, 0.5);
      for (const s of f) {
        if (s.t < 0.2) continue;
        if (s.t > 0.36) break;
        if (
          Math.sign(s.x - NET_X) === p.side &&
          Math.abs(s.x - hx) < 36 &&
          s.y < GROUND_Y - 160 &&
          s.y > GROUND_Y - 230
        ) {
          jumpPlayer(p);
          c.jumpPlan = false;
          break;
        }
      }
    }

    if (c.canDive && p.onGround && p.mode === 'ready') {
      const g = forecastShuttle(sh, 0.5);
      const last = g.length > 0 ? g[g.length - 1]! : null;
      if (
        last &&
        last.landed &&
        Math.sign(last.x - NET_X) === p.side &&
        last.x >= LEFT_IN &&
        last.x <= RIGHT_IN &&
        last.t < 0.42 &&
        Math.abs(last.x - p.x) < 200 &&
        (Math.abs(last.x - hx) - 40) / (PLAYER_SPEED * cfg.speed) > last.t
      ) {
        const dir: CourtSide = last.x >= p.x ? 1 : -1;
        divePlayer(state, p, dir, clamp(Math.abs(last.x - p.x) - 50, 30, DEFAULT_DIVE_DIST));
        c.canDive = false;
      }
    }
  }

  if (state.phase !== 'rally' && state.phase !== 'serve') return 0;
  if (c.target === null) return 0;
  const dx = c.target - p.x;
  if (Math.abs(dx) < 5) return 0;
  return Math.sign(dx) * cfg.speed * (Math.abs(dx) < 20 ? 0.5 : 1);
}

const NO_INPUT: BadmintonInputState = { left: false, right: false };

function inputFor(keys: BadmintonInputs, index: PlayerIndex): BadmintonInputState {
  if (Array.isArray(keys)) {
    const pair = keys as readonly [BadmintonInputState, BadmintonInputState];
    return pair[index] ?? NO_INPUT;
  }
  return index === 0 ? (keys as BadmintonInputState) : NO_INPUT;
}

function updatePlayer(
  state: BadmintonState,
  p: BadmintonPlayer,
  dt: number,
  keys: BadmintonInputState,
  random: RandomSource,
): void {
  if (p.mode === 'dive') {
    p.modeT -= dt;
    p.x += p.diveDir * DIVE_SPEED * dt;
    if (p.modeT <= 0) {
      p.mode = 'recover';
      p.modeT = DIVE_RECOVER_SEC;
    }
  } else if (p.mode === 'recover') {
    p.modeT -= dt;
    if (p.modeT <= 0) {
      p.mode = 'ready';
    }
  }

  if (p.mode !== 'dive' && p.mode !== 'recover') {
    let mv = p.human ? (keys.right ? 1 : 0) - (keys.left ? 1 : 0) : cpuThink(state, p, dt, random);
    if (state.phase === 'serve' && state.players[state.server] === p) mv = 0;
    if (state.phase === 'point' || state.phase === 'over') mv = 0;
    p.vx = mv * PLAYER_SPEED;
    p.x += p.vx * dt;
  } else if (p.mode === 'recover') {
    p.vx = 0;
  }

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

  if (p.onGround && Math.abs(p.vx) > 1) {
    p.leg += dt * Math.abs(p.vx) * 0.055;
  }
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

export function awardPoint(
  state: BadmintonState,
  winner: PlayerIndex,
  reason: PointReason,
  events: BadmintonEvent[],
): void {
  state.score[winner]++;
  state.bestRally = Math.max(state.bestRally, state.rally);
  state.phase = 'point';
  state.msgT = POINT_PAUSE_SEC;
  state.server = winner;

  const wPlayer = state.players[winner];
  const lPlayer = state.players[winner === 0 ? 1 : 0];
  wPlayer.happyT = POINT_PAUSE_SEC;
  lPlayer.sadT = POINT_PAUSE_SEC;
  state.pointWinner = winner;
  state.why = reason;

  events.push({
    type: 'point',
    winner,
    reason,
    score: [state.score[0], state.score[1]],
    rally: state.rally,
    bestRally: state.bestRally,
  });
}

function handleShuttleLanded(state: BadmintonState, events: BadmintonEvent[]): void {
  const sh = state.shuttle;
  const x = sh.x;
  const inBounds = x >= LEFT_IN && x <= RIGHT_IN;
  const landSide: CourtSide = x < NET_X ? -1 : 1;
  const loserSide: CourtSide = inBounds
    ? landSide
    : sh.lastHitter !== null
      ? state.players[sh.lastHitter].side
      : landSide;
  const winner: PlayerIndex = loserSide === -1 ? 1 : 0;
  const reason: PointReason = inBounds ? (sh.net ? 'net' : '') : 'out';
  awardPoint(state, winner, reason, events);
}

/**
 * Runs one key press for one player. Player 1 is the pup on the left and is
 * the default, so 1-player callers pass nothing extra. In 2 players, pass the
 * player's own index; `keys` may be one player's input or both.
 */
export function triggerBadmintonAction(
  state: BadmintonState,
  action: GameAction,
  keys: BadmintonInputs,
  random: RandomSource = Math.random,
  playerIndex: PlayerIndex = 0,
): BadmintonEvent[] {
  const events: BadmintonEvent[] = [];
  const actor = state.players[playerIndex];
  if (!actor.human) return events;
  const isShot = action === 'clear' || action === 'drop' || action === 'smash';

  if (state.paused) {
    state.paused = false;
    return events;
  }

  if (state.phase === 'over') {
    if (isShot) {
      startNewMatch(state, false);
    }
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

  if (state.phase !== 'rally') {
    return events;
  }

  if (action === 'jump') {
    jumpPlayer(actor);
  } else if (action === 'dive') {
    const input = inputFor(keys, playerIndex);
    const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const shuttleDir = Math.sign(state.shuttle.x - actor.x);
    const dir = (moveDir || shuttleDir || actor.face) as CourtSide;
    divePlayer(state, actor, dir);
  } else {
    actor.swingT = SWING_WINDOW_SEC;
    actor.swingType = action;
    const kind: SwingKind = action === 'smash' ? 'slam' : 'swing';
    actor.swingKind = kind;
    actor.swingAnim = swingSeconds(kind);
  }

  return events;
}

export function stepBadminton(
  state: BadmintonState,
  dt: number,
  keys: BadmintonInputs,
  random: RandomSource = Math.random,
): BadmintonEvent[] {
  const events: BadmintonEvent[] = [];

  for (const fx of state.fx) {
    fx.age += dt;
  }
  state.fx = state.fx.filter((f) => f.age < f.life);
  state.banner = Math.max(0, state.banner - dt);

  if (state.paused) {
    return events;
  }

  for (const p of state.players) {
    updatePlayer(state, p, dt, inputFor(keys, p.index), random);
  }

  const sh = state.shuttle;
  if (state.phase === 'serve') {
    const sv = state.players[state.server];
    sh.x = sv.x + sv.face * 42;
    sh.y = sv.y - 40;
    sh.vx = 0;
    sh.vy = 0;

    if (!sv.human) {
      state.serveT += dt;
      if (state.serveT > CPU_SERVE_DELAY_SEC) {
        const r = random();
        const serveType: ShotInput = r < 0.55 ? 'clear' : r < 0.9 ? 'drop' : 'smash';
        performServe(state, sv, serveType, random, events);
      }
    }
  } else if (state.phase === 'rally') {
    const hitNet = stepShuttle(sh, dt);
    if (hitNet) {
      events.push({ type: 'net' });
    }

    if (Math.hypot(sh.vx, sh.vy) > 650) {
      sh.trail.push({ x: sh.x, y: sh.y });
      if (sh.trail.length > 9) sh.trail.shift();
    } else if (sh.trail.length > 0) {
      sh.trail.shift();
    }

    for (const p of state.players) {
      if (state.phase !== 'rally') break;
      if (sh.lastHitter === p.index) continue;
      if (Math.sign(sh.x - NET_X) !== p.side) continue;

      const c = getHitCenter(p);
      if (Math.hypot(sh.x - c.x, sh.y - c.y) > c.r) continue;

      if (p.human) {
        if (p.mode === 'dive') {
          performHit(state, p, 'clear', random, events);
        } else if (p.swingT > 0) {
          performHit(state, p, p.swingType, random, events);
        }
      } else if (!p.cpu.willMiss && p.mode !== 'recover') {
        cpuHit(state, p, random, events);
      }
    }

    if (sh.y >= GROUND_Y) {
      sh.y = GROUND_Y;
      sh.vx = 0;
      sh.vy = 0;
      handleShuttleLanded(state, events);
    }
  } else if (state.phase === 'point') {
    state.msgT -= dt;
    if (state.msgT <= 0) {
      const target = state.config.raceToPoints;
      if (state.score[0] >= target || state.score[1] >= target) {
        state.phase = 'over';
        const winner: PlayerIndex = state.score[0] > state.score[1] ? 0 : 1;
        state.players[winner].happyT = 99;
        state.players[winner === 0 ? 1 : 0].sadT = 0;
        events.push({
          type: 'match_over',
          winner,
          humanWon: state.config.mode === '2p' || winner === 0,
          mode: state.config.mode,
          score: [state.score[0], state.score[1]],
          bestRally: state.bestRally,
        });
      } else {
        setupServe(state);
      }
    }
  }

  return events;
}
