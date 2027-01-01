import {
  buildKeyLabels,
  COURT_WIDTH,
  createDefaultKeybindings,
  getPlayerName,
  getUiStrings,
  GROUND_Y,
  LEFT_IN,
  NET_TOP,
  NET_X,
  RIGHT_IN,
  type BadmintonPlayer,
  type BadmintonState,
  type KeyLabels,
  type Language,
  type SisterRole,
} from '@corner-pup/core';
import {
  drawCourtMessage,
  drawHudCircleButtons,
  drawRallyPill,
  drawScoreboardPill,
  resolveScorePillColors,
} from './hud.js';
import type { PupPalette } from './palette.js';
import { clamp, ell, rr } from './primitives.js';
import { drawPup, type PupEyeMode, type PupMouthMode } from './pup.js';
import { playerPose } from './swing-pose.js';

export interface DrawBadmintonSceneOptions {
  state: BadmintonState;
  littlePalette: PupPalette;
  bigPalette: PupPalette;
  timeSec: number;
  focused?: boolean;
  hoveredButton?: 'pause' | 'close' | null;
  showPauseMessage?: boolean;
  /** Language for the score board and court messages. English when left out. */
  language?: Language;
  /** The keys players have chosen, for the prompts. Starting keys when left out. */
  keyLabels?: KeyLabels;
}

function paletteForRole(
  role: SisterRole,
  littlePalette: PupPalette,
  bigPalette: PupPalette,
): PupPalette {
  return role === 'little' ? littlePalette : bigPalette;
}

export function drawBadmintonCourt(c: CanvasRenderingContext2D): void {
  // Soft elliptical floor glow under the baseline (no hard rectangular edges on dark wallpapers)
  c.save();
  const glow = c.createRadialGradient(
    COURT_WIDTH / 2,
    GROUND_Y + 4,
    24,
    COURT_WIDTH / 2,
    GROUND_Y + 4,
    COURT_WIDTH * 0.48,
  );
  glow.addColorStop(0, 'rgba(255,253,248,0.42)');
  glow.addColorStop(0.7, 'rgba(255,253,248,0.22)');
  glow.addColorStop(1, 'rgba(255,253,248,0)');
  c.fillStyle = glow;
  ell(c, COURT_WIDTH / 2, GROUND_Y + 4, COURT_WIDTH * 0.48, 22);
  c.fill();
  c.restore();

  // Court floor line with subtle cream halo for visibility over any background
  c.save();
  c.lineCap = 'round';
  c.strokeStyle = 'rgba(255,253,248,0.85)';
  c.lineWidth = 6;
  c.beginPath();
  c.moveTo(LEFT_IN - 34, GROUND_Y + 3);
  c.lineTo(RIGHT_IN + 34, GROUND_Y + 3);
  c.stroke();

  c.strokeStyle = 'rgba(122,106,94,0.55)';
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(LEFT_IN - 34, GROUND_Y + 3);
  c.lineTo(RIGHT_IN + 34, GROUND_Y + 3);
  c.stroke();

  // In-bounds baseline markers
  for (const x of [LEFT_IN, RIGHT_IN]) {
    c.strokeStyle = 'rgba(255,253,248,0.92)';
    c.lineWidth = 7;
    c.beginPath();
    c.moveTo(x, GROUND_Y - 3);
    c.lineTo(x, GROUND_Y + 9);
    c.stroke();

    c.strokeStyle = '#5FC4A3';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(x, GROUND_Y - 3);
    c.lineTo(x, GROUND_Y + 9);
    c.stroke();
  }
  c.restore();

  // 3D-skewed solid net matching the preview
  const nl = NET_X - 9;
  const nr = NET_X + 9;
  const sk = 9;
  const nb = GROUND_Y - 4;

  c.fillStyle = '#3FA585';
  ell(c, nl, GROUND_Y + 3, 10, 3.2);
  c.fill();
  ell(c, nr, GROUND_Y - 5, 8, 2.6);
  c.fill();

  c.fillStyle = '#4FAF8F';
  rr(c, nr - 2, NET_TOP - sk - 4, 4, nb - NET_TOP + sk - 4, 2);
  c.fill();

  c.save();
  c.beginPath();
  c.moveTo(nl, NET_TOP);
  c.lineTo(nr, NET_TOP - sk);
  c.lineTo(nr, nb - sk);
  c.lineTo(nl, nb);
  c.closePath();
  c.fillStyle = 'rgba(255,255,255,0.52)';
  c.fill();
  c.clip();

  c.strokeStyle = 'rgba(63,165,133,0.55)';
  c.lineWidth = 1;
  for (let y = NET_TOP - sk; y < nb; y += 8) {
    c.beginPath();
    c.moveTo(nl, y + sk);
    c.lineTo(nr, y);
    c.stroke();
  }
  for (let x = nl + 4.5; x < nr; x += 4.5) {
    c.beginPath();
    c.moveTo(x, NET_TOP - sk);
    c.lineTo(x, nb);
    c.stroke();
  }
  c.restore();

  c.strokeStyle = '#FFFFFF';
  c.lineWidth = 4;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(nl, NET_TOP);
  c.lineTo(nr, NET_TOP - sk);
  c.stroke();

  c.fillStyle = '#4FAF8F';
  rr(c, nl - 2.5, NET_TOP - 5, 5, GROUND_Y - NET_TOP + 8, 2.5);
  c.fill();
}

export function drawBadmintonPlayer(
  c: CanvasRenderingContext2D,
  state: BadmintonState,
  p: BadmintonPlayer,
  pal: PupPalette,
  t: number,
): void {
  const pose = playerPose({
    swingKind: p.swingKind,
    swingAnim: p.swingAnim,
    serveReady: state.phase === 'serve' && state.players[state.server] === p,
    diving: p.mode === 'dive',
  });
  const lift = clamp((GROUND_Y - p.y) / 120, 0, 1);
  c.fillStyle = `rgba(40,40,50,${0.18 * (1 - lift * 0.5)})`;
  ell(c, p.x, GROUND_Y + 2, 28 * (1 - lift * 0.3), 5);
  c.fill();

  const swinging = p.swingAnim > 0;
  const eyes: PupEyeMode =
    p.mode === 'dive'
      ? 'wide'
      : p.happyT > 0
        ? 'happy'
        : p.sadT > 0
          ? 'closed'
          : p.blink > 0
            ? 'closed'
            : 'open';
  const mouth: PupMouthMode =
    pose.mouth ?? (p.happyT > 0 ? 'open' : p.sadT > 0 ? 'flat' : 'w');
  const tilt =
    p.mode === 'dive'
      ? p.diveDir * p.face * 0.95
      : p.mode === 'recover'
        ? p.diveDir * p.face * 0.35
        : swinging
          ? pose.tilt
          : 0;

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
    tilt,
    squash: p.onGround ? p.squash * 0.8 : p.vy < 0 ? -0.5 : 0.2,
    racket: true,
    racketAng: pose.racketAng,
    handDx: pose.handDx,
    handDy: pose.handDy,
    brows: pose.brows,
    headDip: pose.headDip,
    trail: pose.trail ?? undefined,
    earLift: (p.onGround ? 0 : 0.3) + pose.earLift,
  });
}

export function drawShuttle(c: CanvasRenderingContext2D, state: BadmintonState): void {
  const sh = state.shuttle;
  const resting = state.phase !== 'rally';
  const ang = resting ? Math.PI / 2 : Math.atan2(sh.vy, sh.vx);

  if (sh.trail.length > 1) {
    c.save();
    c.lineCap = 'round';
    for (let i = 1; i < sh.trail.length; i++) {
      const a = sh.trail[i - 1]!;
      const b = sh.trail[i]!;
      c.strokeStyle = `rgba(242,138,123,${0.08 + (0.4 * i) / sh.trail.length})`;
      c.lineWidth = 1 + (3 * i) / sh.trail.length;
      c.beginPath();
      c.moveTo(a.x, a.y);
      c.lineTo(b.x, b.y);
      c.stroke();
    }
    c.restore();
  }

  const y = state.phase === 'point' || state.phase === 'over' ? GROUND_Y - 4 : sh.y;
  c.save();
  c.translate(sh.x, y);
  c.rotate(ang);
  c.fillStyle = 'rgba(255,255,255,0.97)';
  c.strokeStyle = 'rgba(120,110,100,0.75)';
  c.lineWidth = 1.1;
  c.beginPath();
  c.moveTo(-2, -4);
  c.lineTo(-16, -8.5);
  c.quadraticCurveTo(-19, 0, -16, 8.5);
  c.lineTo(-2, 4);
  c.closePath();
  c.fill();
  c.stroke();

  c.strokeStyle = 'rgba(120,110,100,0.35)';
  c.beginPath();
  c.moveTo(-3, 0);
  c.lineTo(-17, 0);
  c.stroke();

  c.fillStyle = '#F28A7B';
  ell(c, 1, 0, 4.6, 4.6);
  c.fill();
  c.restore();

  if (sh.y < -4 && state.phase === 'rally') {
    c.fillStyle = '#F28A7B';
    c.strokeStyle = '#FFFDF8';
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(sh.x, 6);
    c.lineTo(sh.x - 7, 17);
    c.lineTo(sh.x + 7, 17);
    c.closePath();
    c.fill();
    c.stroke();
  }
}

function drawBadmintonHud(
  c: CanvasRenderingContext2D,
  state: BadmintonState,
  littlePalette: PupPalette,
  bigPalette: PupPalette,
  hoveredButton: 'pause' | 'close' | null,
  language: Language,
): void {
  const t = getUiStrings(language).badminton;
  const A = state.players[0];
  const B = state.players[1];
  const pa = paletteForRole(A.role, littlePalette, bigPalette);
  const pb = paletteForRole(B.role, littlePalette, bigPalette);
  const twoPlayers = state.config.mode === '2p';

  drawScoreboardPill(c, {
    left: {
      name: getPlayerName(state, A),
      caption: twoPlayers ? t.hudPlayer1 : t.hudYou,
      score: String(state.score[0]),
      palette: pa,
    },
    right: {
      name: getPlayerName(state, B),
      caption: twoPlayers ? t.hudPlayer2 : t.hudComputer(state.config.cpuLevel),
      score: String(state.score[1]),
      palette: pb,
    },
    colors: resolveScorePillColors(A.role, pa, pb),
    centerLabel: t.hudRaceTo,
    centerValue: String(state.config.raceToPoints),
  });
  drawRallyPill(c, t.hudRally(state.rally), t.hudBest(state.bestRally));
  drawHudCircleButtons(c, hoveredButton, state.paused);
}

export function drawBadmintonScene(
  c: CanvasRenderingContext2D,
  o: DrawBadmintonSceneOptions,
): void {
  const { state, littlePalette, bigPalette, timeSec } = o;
  const language = o.language ?? 'en';
  const t = getUiStrings(language).badminton;
  const mode = state.config.mode;
  const labels = o.keyLabels ?? buildKeyLabels(createDefaultKeybindings(), 'badminton', mode);
  const k1 = labels.players[0];
  const k2 = labels.players[1];
  if (!k1) return;

  drawBadmintonCourt(c);

  for (const fx of state.fx) {
    const k = fx.age / fx.life;
    c.strokeStyle = `rgba(242,138,123,${clamp(1 - k, 0, 1)})`;
    c.lineWidth = 2.5;
    ell(c, fx.x, fx.y, 8 + k * 18, 8 + k * 18);
    c.stroke();
  }

  const p0 = state.players[0];
  const p1 = state.players[1];
  drawBadmintonPlayer(c, state, p0, paletteForRole(p0.role, littlePalette, bigPalette), timeSec);
  drawBadmintonPlayer(c, state, p1, paletteForRole(p1.role, littlePalette, bigPalette), timeSec);

  drawBadmintonHud(c, state, littlePalette, bigPalette, o.hoveredButton ?? null, language);
  drawShuttle(c, state);

  if (state.paused) {
    if (o.showPauseMessage !== false) {
      drawCourtMessage(c, t.paused, t.pausedHint(labels.pause), 150);
    }
  } else if (state.phase === 'over') {
    const winner = state.score[0] > state.score[1] ? 0 : 1;
    const hi = Math.max(state.score[0], state.score[1]);
    const lo = Math.min(state.score[0], state.score[1]);
    const again = mode === '2p' && k2 ? `${k1.clear} / ${k2.clear}` : k1.clear;
    drawCourtMessage(
      c,
      t.matchWon(getPlayerName(state, state.players[winner]), hi, lo),
      t.playAgainHint(again),
      150,
    );
  } else if (state.phase === 'point') {
    const scorer = state.players[state.pointWinner ?? state.server];
    const why = state.why === 'out' ? t.reasonOut : state.why === 'net' ? t.reasonNet : null;
    drawCourtMessage(c, t.scores(getPlayerName(state, scorer)), why, 150);
  } else if (state.banner > 0) {
    drawCourtMessage(c, t.letsPlay, null, 150);
  } else if (state.phase === 'serve' && mode === '2p' && k2) {
    const keys = state.server === 0 ? k1 : k2;
    const who = state.server === 0 ? t.hudPlayer1 : t.hudPlayer2;
    drawCourtMessage(
      c,
      t.playerToServe(who, keys.clear),
      t.twoPlayerServeHint(keys.clear, keys.drop, keys.smash),
      150,
    );
  } else if (state.phase === 'serve' && state.server === 0 && state.fresh) {
    const focused = o.focused ?? true;
    drawCourtMessage(
      c,
      focused ? t.pressToServe(k1.clear) : t.clickThenServe(k1.clear),
      t.firstServeHint(k1.left, k1.right, k1.drop, k1.smash),
      150,
    );
  } else if (state.phase === 'serve' && state.server === 0) {
    drawCourtMessage(c, null, t.serveHint(k1.clear, k1.drop, k1.smash), 122);
  }
}
