import {
  buildKeyLabels,
  BALL_RADIUS,
  COURT_WIDTH,
  createDefaultKeybindings,
  getTennisPlayerName,
  getUiStrings,
  GROUND_Y,
  LEFT_IN,
  NET_X,
  RIGHT_IN,
  TENNIS_NET_TOP,
  tennisPointLabels,
  type KeyLabels,
  type Language,
  type SisterRole,
  type TennisPlayer,
  type TennisState,
  type TennisSurface,
} from '@corner-pup/core';
import {
  drawCourtMessage,
  drawHudCircleButtons,
  drawRallyPill,
  drawScoreboardPill,
  drawTennisScoreboardPill,
  resolveScorePillColors,
} from './hud.js';
import type { PupPalette } from './palette.js';
import { clamp, ell, rr } from './primitives.js';
import { drawPup, type PupEyeMode, type PupMouthMode } from './pup.js';
import { playerPose } from './swing-pose.js';

export interface DrawTennisSceneOptions {
  state: TennisState;
  littlePalette: PupPalette;
  bigPalette: PupPalette;
  timeSec: number;
  focused?: boolean;
  hoveredButton?: 'pause' | 'close' | null;
  showPauseMessage?: boolean;
  language?: Language;
  keyLabels?: KeyLabels;
}

interface SurfaceLook {
  /** The translucent strip. */
  base: string;
  /** Mowing stripes, clay speckle or the hard court's lighter bands. */
  band: string;
  edge: string;
  line: string;
}

const SURFACES: Record<TennisSurface, SurfaceLook> = {
  grass: {
    base: 'rgba(98,184,112,0.62)',
    band: 'rgba(150,216,138,0.38)',
    edge: 'rgba(48,128,84,0.75)',
    line: 'rgba(255,255,255,0.95)',
  },
  clay: {
    base: 'rgba(216,124,84,0.66)',
    band: 'rgba(238,160,118,0.34)',
    edge: 'rgba(150,78,50,0.75)',
    line: 'rgba(255,248,236,0.95)',
  },
  hard: {
    base: 'rgba(72,140,204,0.62)',
    band: 'rgba(120,176,226,0.34)',
    edge: 'rgba(38,88,150,0.75)',
    line: 'rgba(255,255,255,0.95)',
  },
};

// The strip reaches a little above the pups' feet and a little below them, so
// they stand on the court rather than on its edge.
const STRIP_TOP = GROUND_Y - 14;
const STRIP_HEIGHT = 42;
const STRIP_LEFT = LEFT_IN - 40;
const STRIP_RIGHT = RIGHT_IN + 40;
/** The row the ball's shadow and bounce rings sit on. */
const STRIP_MID = GROUND_Y + 3;
const STRIP_CENTER = STRIP_TOP + STRIP_HEIGHT / 2;

function paletteForRole(
  role: SisterRole,
  littlePalette: PupPalette,
  bigPalette: PupPalette,
): PupPalette {
  return role === 'little' ? littlePalette : bigPalette;
}

export function drawTennisCourt(c: CanvasRenderingContext2D, surface: TennisSurface): void {
  const look = SURFACES[surface];

  // A soft glow under the strip keeps it readable over a dark wallpaper.
  c.save();
  const glow = c.createRadialGradient(
    COURT_WIDTH / 2,
    STRIP_CENTER,
    24,
    COURT_WIDTH / 2,
    STRIP_CENTER,
    COURT_WIDTH * 0.5,
  );
  glow.addColorStop(0, 'rgba(255,253,248,0.34)');
  glow.addColorStop(0.7, 'rgba(255,253,248,0.16)');
  glow.addColorStop(1, 'rgba(255,253,248,0)');
  c.fillStyle = glow;
  ell(c, COURT_WIDTH / 2, STRIP_CENTER, COURT_WIDTH * 0.5, 34);
  c.fill();
  c.restore();

  // The strip itself.
  c.save();
  rr(c, STRIP_LEFT, STRIP_TOP, STRIP_RIGHT - STRIP_LEFT, STRIP_HEIGHT, 10);
  c.fillStyle = look.base;
  c.fill();
  c.clip();

  c.fillStyle = look.band;
  if (surface === 'clay') {
    for (let i = 0; i < 90; i++) {
      const x = STRIP_LEFT + ((i * 97) % (STRIP_RIGHT - STRIP_LEFT));
      const y = STRIP_TOP + 4 + ((i * 53) % (STRIP_HEIGHT - 8));
      ell(c, x, y, 2.2, 1.2);
      c.fill();
    }
  } else {
    const bandW = 60;
    for (let x = STRIP_LEFT, i = 0; x < STRIP_RIGHT; x += bandW, i++) {
      if (i % 2 === 0) c.fillRect(x, STRIP_TOP, bandW, STRIP_HEIGHT);
    }
  }
  c.restore();

  c.strokeStyle = look.edge;
  c.lineWidth = 2;
  rr(c, STRIP_LEFT, STRIP_TOP, STRIP_RIGHT - STRIP_LEFT, STRIP_HEIGHT, 10);
  c.stroke();

  // White court lines: far and near sidelines, the baselines, the service lines
  // and the center service line.
  const far = STRIP_TOP + 5;
  const near = STRIP_TOP + STRIP_HEIGHT - 6;
  const mid = (far + near) / 2;
  c.save();
  c.strokeStyle = look.line;
  c.lineWidth = 2;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(LEFT_IN, far);
  c.lineTo(RIGHT_IN, far);
  c.moveTo(LEFT_IN, near);
  c.lineTo(RIGHT_IN, near);
  for (const x of [LEFT_IN, RIGHT_IN]) {
    c.moveTo(x, far);
    c.lineTo(x, near);
  }
  for (const d of [-210, 210]) {
    c.moveTo(NET_X + d, far);
    c.lineTo(NET_X + d, near);
  }
  c.moveTo(NET_X - 210, mid);
  c.lineTo(NET_X + 210, mid);
  c.stroke();
  c.restore();

  // The low net, with a skew so it reads as standing across the court.
  const nl = NET_X - 8;
  const nr = NET_X + 8;
  const sk = 8;
  const nb = GROUND_Y - 2;
  const top = TENNIS_NET_TOP;

  c.fillStyle = 'rgba(40,40,50,0.2)';
  ell(c, NET_X, STRIP_MID, 16, 4);
  c.fill();

  c.fillStyle = '#E8E2D6';
  rr(c, nr - 2, top - sk - 3, 4, nb - top + sk - 1, 2);
  c.fill();

  c.save();
  c.beginPath();
  c.moveTo(nl, top);
  c.lineTo(nr, top - sk);
  c.lineTo(nr, nb - sk);
  c.lineTo(nl, nb);
  c.closePath();
  c.fillStyle = 'rgba(255,255,255,0.42)';
  c.fill();
  c.clip();
  c.strokeStyle = 'rgba(70,70,80,0.5)';
  c.lineWidth = 0.9;
  for (let y = top - sk; y < nb; y += 6) {
    c.beginPath();
    c.moveTo(nl, y + sk);
    c.lineTo(nr, y);
    c.stroke();
  }
  for (let x = nl + 4; x < nr; x += 4) {
    c.beginPath();
    c.moveTo(x, top - sk);
    c.lineTo(x, nb);
    c.stroke();
  }
  c.restore();

  c.strokeStyle = '#FFFFFF';
  c.lineWidth = 3.4;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(nl, top);
  c.lineTo(nr, top - sk);
  c.stroke();

  c.fillStyle = '#F4EFE4';
  rr(c, nl - 2.5, top - 4, 5, GROUND_Y - top + 4, 2.5);
  c.fill();
  c.strokeStyle = 'rgba(120,110,100,0.55)';
  c.lineWidth = 0.8;
  rr(c, nl - 2.5, top - 4, 5, GROUND_Y - top + 4, 2.5);
  c.stroke();
}

export function drawTennisPlayer(
  c: CanvasRenderingContext2D,
  state: TennisState,
  p: TennisPlayer,
  pal: PupPalette,
  t: number,
): void {
  const pose = playerPose({
    swingKind: p.swingKind,
    swingAnim: p.swingAnim,
    serveReady: state.phase === 'serve' && state.players[state.server] === p,
  });
  const lift = clamp((GROUND_Y - p.y) / 120, 0, 1);
  c.fillStyle = `rgba(40,40,50,${0.2 * (1 - lift * 0.5)})`;
  ell(c, p.x, GROUND_Y + 2, 28 * (1 - lift * 0.3), 5);
  c.fill();

  const swinging = p.swingAnim > 0;
  const eyes: PupEyeMode =
    p.happyT > 0 ? 'happy' : p.sadT > 0 ? 'closed' : p.blink > 0 ? 'closed' : 'open';
  const mouth: PupMouthMode = pose.mouth ?? (p.happyT > 0 ? 'open' : p.sadT > 0 ? 'flat' : 'w');

  drawPup(c, {
    x: p.x,
    y: p.y - pose.lift,
    s: 0.92,
    face: p.face,
    pal,
    t,
    bob: p.onGround && Math.abs(p.vx) < 1 ? Math.sin(t * 3 + p.side) * 1.2 : 0,
    wag: p.happyT > 0 ? 16 : 5,
    eyes,
    mouth,
    leg: p.leg,
    held: !p.onGround || pose.lift > 2,
    tilt: swinging ? pose.tilt : 0,
    squash: p.onGround ? p.squash * 0.8 : p.vy < 0 ? -0.5 : 0.2,
    racket: true,
    racketStyle: 'tennis',
    racketAng: pose.racketAng,
    handDx: pose.handDx,
    handDy: pose.handDy,
    brows: pose.brows,
    headDip: pose.headDip,
    trail: pose.trail ?? undefined,
    earLift: (p.onGround ? 0 : 0.3) + pose.earLift,
  });
}

/** The bounce rings and the ball's shadow, drawn under the players and the ball. */
function drawBallGround(c: CanvasRenderingContext2D, state: TennisState): void {
  for (const ring of state.bounceFx) {
    const k = ring.age / ring.life;
    c.strokeStyle = `rgba(255,255,255,${clamp(0.85 * (1 - k), 0, 1)})`;
    c.lineWidth = 2;
    ell(c, ring.x, STRIP_MID, 6 + k * 30, 2 + k * 7);
    c.stroke();
    c.fillStyle = `rgba(255,255,255,${clamp(0.6 * (1 - k), 0, 1)})`;
    for (const dx of [-1, 1]) {
      ell(c, ring.x + dx * (8 + k * 26), STRIP_MID - 2 - k * 9, 1.8, 1.8);
      c.fill();
    }
  }

  const b = state.ball;
  const height = clamp(GROUND_Y - BALL_RADIUS - b.y, 0, 400);
  const shrink = 1 - clamp(height / 320, 0, 1) * 0.5;
  c.fillStyle = `rgba(30,30,40,${0.3 * (1 - clamp(height / 420, 0, 0.7))})`;
  ell(c, b.x, STRIP_MID, 9 * shrink, 2.6 * shrink);
  c.fill();
}

export function drawTennisBall(c: CanvasRenderingContext2D, state: TennisState): void {
  const b = state.ball;

  if (b.trail.length > 1) {
    c.save();
    c.lineCap = 'round';
    for (let i = 1; i < b.trail.length; i++) {
      const a = b.trail[i - 1]!;
      const e = b.trail[i]!;
      c.strokeStyle = `rgba(214,222,70,${0.08 + (0.4 * i) / b.trail.length})`;
      c.lineWidth = 2 + (5 * i) / b.trail.length;
      c.beginPath();
      c.moveTo(a.x, a.y);
      c.lineTo(e.x, e.y);
      c.stroke();
    }
    c.restore();
  }

  c.save();
  c.translate(b.x, b.y);
  c.rotate(b.rot);
  const grad = c.createRadialGradient(-2.4, -2.4, 1, 0, 0, BALL_RADIUS + 1);
  grad.addColorStop(0, '#F4EF7A');
  grad.addColorStop(1, '#C9D22E');
  c.fillStyle = grad;
  ell(c, 0, 0, BALL_RADIUS, BALL_RADIUS);
  c.fill();
  c.save();
  ell(c, 0, 0, BALL_RADIUS, BALL_RADIUS);
  c.clip();
  c.strokeStyle = 'rgba(255,255,255,0.9)';
  c.lineWidth = 1.5;
  c.beginPath();
  c.arc(-BALL_RADIUS * 1.15, 0, BALL_RADIUS * 1.2, -0.95, 0.95);
  c.stroke();
  c.beginPath();
  c.arc(BALL_RADIUS * 1.15, 0, BALL_RADIUS * 1.2, Math.PI - 0.95, Math.PI + 0.95);
  c.stroke();
  c.restore();
  c.strokeStyle = 'rgba(120,128,30,0.7)';
  c.lineWidth = 0.9;
  ell(c, 0, 0, BALL_RADIUS, BALL_RADIUS);
  c.stroke();
  c.restore();

  if (b.y < -4 && state.phase === 'rally') {
    c.fillStyle = '#C9D22E';
    c.strokeStyle = '#FFFDF8';
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(b.x, 6);
    c.lineTo(b.x - 7, 17);
    c.lineTo(b.x + 7, 17);
    c.closePath();
    c.fill();
    c.stroke();
  }
}

function drawTennisHud(
  c: CanvasRenderingContext2D,
  state: TennisState,
  littlePalette: PupPalette,
  bigPalette: PupPalette,
  hoveredButton: 'pause' | 'close' | null,
  language: Language,
): void {
  const strings = getUiStrings(language);
  const t = strings.badminton;
  const tt = strings.tennis;
  const A = state.players[0];
  const B = state.players[1];
  const pa = paletteForRole(A.role, littlePalette, bigPalette);
  const pb = paletteForRole(B.role, littlePalette, bigPalette);
  const twoPlayers = state.config.mode === '2p';
  const colors = resolveScorePillColors(A.role, pa, pb);
  const captionA = twoPlayers ? t.hudPlayer1 : t.hudYou;
  const captionB = twoPlayers ? t.hudPlayer2 : t.hudComputer(state.config.cpuLevel);
  const serving = state.server === 0 ? 'left' : 'right';
  const tennisScoring = state.config.scoring === 'tennis';
  const labels = tennisPointLabels(state.config.scoring, state.score.points).labels;

  if (tennisScoring) {
    drawTennisScoreboardPill(c, {
      left: {
        name: getTennisPlayerName(state, A),
        caption: captionA,
        games: String(state.score.games[0]),
        points: labels[0],
        palette: pa,
      },
      right: {
        name: getTennisPlayerName(state, B),
        caption: captionB,
        games: String(state.score.games[1]),
        points: labels[1],
        palette: pb,
      },
      colors,
      serving,
      centerLabel: tt.hudFirstTo,
      centerValue: String(state.config.raceToGames),
    });
  } else {
    drawScoreboardPill(c, {
      left: {
        name: getTennisPlayerName(state, A),
        caption: captionA,
        score: labels[0],
        palette: pa,
      },
      right: {
        name: getTennisPlayerName(state, B),
        caption: captionB,
        score: labels[1],
        palette: pb,
      },
      colors,
      serving,
      centerLabel: t.hudRaceTo,
      centerValue: String(state.config.raceToPoints),
    });
  }
  drawRallyPill(c, t.hudRally(state.rally), t.hudBest(state.bestRally));
  drawHudCircleButtons(c, hoveredButton, state.paused);
}

function reasonText(state: TennisState, language: Language): string | null {
  const t = getUiStrings(language).badminton;
  const tt = getUiStrings(language).tennis;
  switch (state.why) {
    case 'out':
      return t.reasonOut;
    case 'net':
      return t.reasonNet;
    case 'bounce':
      return tt.reasonBounce;
    case 'serve':
      return tt.reasonServe;
    default:
      return null;
  }
}

/** What the referee calls after a point: the game, deuce, advantage or the score. */
function callText(state: TennisState, language: Language): string | null {
  if (state.config.scoring !== 'tennis') return null;
  const tt = getUiStrings(language).tennis;
  const { labels, call } = tennisPointLabels('tennis', state.score.points);
  if (call?.type === 'deuce') return tt.deuce;
  if (call?.type === 'advantage') {
    return tt.advantage(getTennisPlayerName(state, state.players[call.player]));
  }
  return tt.gameScore(labels[0], labels[1]);
}

function joinLines(parts: ReadonlyArray<string | null>): string | null {
  const kept = parts.filter((p): p is string => Boolean(p));
  return kept.length > 0 ? kept.join(' · ') : null;
}

export function drawTennisScene(c: CanvasRenderingContext2D, o: DrawTennisSceneOptions): void {
  const { state, littlePalette, bigPalette, timeSec } = o;
  const language = o.language ?? 'en';
  const strings = getUiStrings(language);
  const t = strings.badminton;
  const tt = strings.tennis;
  const mode = state.config.mode;
  const labels = o.keyLabels ?? buildKeyLabels(createDefaultKeybindings(), 'tennis', mode);
  const k1 = labels.players[0];
  const k2 = labels.players[1];
  if (!k1) return;

  drawTennisCourt(c, state.config.surface);
  drawBallGround(c, state);

  for (const fx of state.fx) {
    const k = fx.age / fx.life;
    c.strokeStyle = `rgba(214,222,70,${clamp(1 - k, 0, 1)})`;
    c.lineWidth = 2.5;
    ell(c, fx.x, fx.y, 8 + k * 18, 8 + k * 18);
    c.stroke();
  }

  const p0 = state.players[0];
  const p1 = state.players[1];
  drawTennisPlayer(c, state, p0, paletteForRole(p0.role, littlePalette, bigPalette), timeSec);
  drawTennisPlayer(c, state, p1, paletteForRole(p1.role, littlePalette, bigPalette), timeSec);

  drawTennisHud(c, state, littlePalette, bigPalette, o.hoveredButton ?? null, language);
  drawTennisBall(c, state);

  const name = (i: 0 | 1): string => getTennisPlayerName(state, state.players[i]);

  if (state.paused) {
    if (o.showPauseMessage !== false) {
      drawCourtMessage(c, t.paused, t.pausedHint(labels.pause), 150);
    }
  } else if (state.phase === 'over') {
    const tennisScoring = state.config.scoring === 'tennis';
    const a = tennisScoring ? state.score.games[0] : state.score.points[0];
    const b = tennisScoring ? state.score.games[1] : state.score.points[1];
    const winner = a > b ? 0 : 1;
    const hi = Math.max(a, b);
    const lo = Math.min(a, b);
    const again = mode === '2p' && k2 ? `${k1.hit} / ${k2.hit}` : k1.hit;
    drawCourtMessage(
      c,
      tennisScoring ? tt.matchWonGames(name(winner), hi, lo) : t.matchWon(name(winner), hi, lo),
      t.playAgainHint(again),
      150,
    );
  } else if (state.phase === 'point') {
    const scorer = state.pointWinner ?? state.server;
    if (state.gameWinner !== null) {
      drawCourtMessage(c, tt.gameWon(name(state.gameWinner)), reasonText(state, language), 150);
    } else {
      drawCourtMessage(
        c,
        t.scores(name(scorer)),
        joinLines([reasonText(state, language), callText(state, language)]),
        150,
      );
    }
  } else if (state.banner > 0) {
    drawCourtMessage(c, t.letsPlay, null, 150);
  } else if (state.phase === 'serve' && mode === '2p' && k2) {
    const keys = state.server === 0 ? k1 : k2;
    const who = state.server === 0 ? t.hudPlayer1 : t.hudPlayer2;
    drawCourtMessage(
      c,
      tt.playerToServe(who, keys.hit),
      tt.twoPlayerServeHint(keys.hit, keys.smash),
      150,
    );
  } else if (state.phase === 'serve' && state.server === 0 && state.fresh) {
    const focused = o.focused ?? true;
    drawCourtMessage(
      c,
      focused ? tt.pressToServe(k1.hit) : tt.clickThenServe(k1.hit),
      tt.firstServeHint(k1.left, k1.right, k1.hit, k1.smash),
      150,
    );
  } else if (state.phase === 'serve' && state.server === 0) {
    drawCourtMessage(c, null, tt.serveHint(k1.hit, k1.smash), 122);
  }
}
