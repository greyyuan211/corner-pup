import {
  COURT_WIDTH,
  getPlayerName,
  getRacketAngle,
  GROUND_Y,
  LEFT_IN,
  NET_TOP,
  NET_X,
  RIGHT_IN,
  type BadmintonPlayer,
  type BadmintonState,
  type SisterRole,
} from '@corner-pup/core';
import { hexToRgb, inkOn, type PupPalette } from './palette.js';
import { clamp, ell, fitText, rr, UI_FONT } from './primitives.js';
import { drawHeadIcon, drawPup, type PupEyeMode, type PupMouthMode } from './pup.js';

export const HUD_PAUSE_BTN = { x: COURT_WIDTH - 74, y: 30, r: 18 } as const;
export const HUD_CLOSE_BTN = { x: COURT_WIDTH - 30, y: 30, r: 18 } as const;

export interface ScorePillColors {
  left: string;
  right: string;
  leftInk: '#FFFFFF' | '#4A3B32';
  rightInk: '#FFFFFF' | '#4A3B32';
}

export function colorsAreClose(a: string, b: string): boolean {
  const x = hexToRgb(a);
  const y = hexToRgb(b);
  return Math.abs(x[0] - y[0]) + Math.abs(x[1] - y[1]) + Math.abs(x[2] - y[2]) < 90;
}

export function resolveScorePillColors(
  leftRole: SisterRole,
  leftPal: PupPalette,
  rightPal: PupPalette,
): ScorePillColors {
  let left = leftPal.scarf;
  let right = rightPal.scarf;
  if (colorsAreClose(left, right)) {
    if (leftRole === 'little') {
      left = leftPal.ear;
    } else {
      right = rightPal.ear;
    }
  }
  return {
    left,
    right,
    leftInk: inkOn(left),
    rightInk: inkOn(right),
  };
}

export interface DrawBadmintonSceneOptions {
  state: BadmintonState;
  littlePalette: PupPalette;
  bigPalette: PupPalette;
  timeSec: number;
  focused?: boolean;
  hoveredButton?: 'pause' | 'close' | null;
  showPauseMessage?: boolean;
  pictures?: {
    littleSister?: CanvasImageSource | null;
    bigSister?: CanvasImageSource | null;
  };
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
  picture?: CanvasImageSource | null,
): void {
  const lift = clamp((GROUND_Y - p.y) / 120, 0, 1);
  c.fillStyle = `rgba(40,40,50,${0.18 * (1 - lift * 0.5)})`;
  ell(c, p.x, GROUND_Y + 2, 28 * (1 - lift * 0.3), 5);
  c.fill();

  const k = p.swingAnim > 0 ? 1 - p.swingAnim / 0.26 : -1;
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
    k > 0.25 && k < 0.75
      ? 'open'
      : p.happyT > 0
        ? 'open'
        : p.sadT > 0
          ? 'flat'
          : 'w';
  const tilt =
    p.mode === 'dive'
      ? p.diveDir * p.face * 0.95
      : p.mode === 'recover'
        ? p.diveDir * p.face * 0.35
        : 0;

  drawPup(c, {
    x: p.x,
    y: p.y,
    s: 0.92,
    face: p.face,
    pal,
    t,
    bob: p.onGround && Math.abs(p.vx) < 1 ? Math.sin(t * 3 + p.side) * 1.2 : 0,
    wag: p.happyT > 0 ? 16 : 5,
    eyes,
    mouth,
    leg: p.leg,
    held: !p.onGround,
    tilt,
    squash: p.onGround ? p.squash * 0.8 : p.vy < 0 ? -0.5 : 0.2,
    racket: true,
    racketAng: getRacketAngle(state, p),
    earLift: p.onGround ? 0 : 0.3,
    picture,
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
): void {
  const A = state.players[0];
  const B = state.players[1];
  const pa = paletteForRole(A.role, littlePalette, bigPalette);
  const pb = paletteForRole(B.role, littlePalette, bigPalette);
  const pills = resolveScorePillColors(A.role, pa, pb);

  // Center scoreboard pill
  const cx = COURT_WIDTH / 2;
  const y = 10;
  const w = 452;
  const h = 46;

  c.save();
  c.shadowColor = 'rgba(40,40,60,0.14)';
  c.shadowBlur = 8;
  c.shadowOffsetY = 2;
  c.fillStyle = 'rgba(255,253,248,0.97)';
  rr(c, cx - w / 2, y, w, h, 23);
  c.fill();
  c.restore();

  c.strokeStyle = '#EADFCC';
  c.lineWidth = 1;
  rr(c, cx - w / 2, y, w, h, 23);
  c.stroke();

  drawHeadIcon(c, cx - w / 2 + 25, y + h / 2 + 1, 13, pa);
  drawHeadIcon(c, cx + w / 2 - 25, y + h / 2 + 1, 13, pb);

  c.textBaseline = 'middle';
  c.fillStyle = '#4A3B32';
  c.font = `700 13px ${UI_FONT}`;
  c.textAlign = 'left';
  c.fillText(fitText(getPlayerName(state, A), 11), cx - w / 2 + 46, y + 17);
  c.textAlign = 'right';
  c.fillText(fitText(getPlayerName(state, B), 11), cx + w / 2 - 46, y + 17);

  const cpuLabel = `${state.config.cpuLevel.charAt(0).toUpperCase()}${state.config.cpuLevel.slice(1)} computer`;
  c.fillStyle = '#7A6A5E';
  c.font = `600 11px ${UI_FONT}`;
  c.textAlign = 'left';
  c.fillText('You', cx - w / 2 + 46, y + 32);
  c.textAlign = 'right';
  c.fillText(cpuLabel, cx + w / 2 - 46, y + 32);

  c.fillStyle = pills.left;
  rr(c, cx - 74, y + 7, 44, 32, 10);
  c.fill();
  c.fillStyle = pills.right;
  rr(c, cx + 30, y + 7, 44, 32, 10);
  c.fill();

  c.font = `800 20px ${UI_FONT}`;
  c.textAlign = 'center';
  c.fillStyle = pills.leftInk;
  c.fillText(String(state.score[0]), cx - 52, y + 24);
  c.fillStyle = pills.rightInk;
  c.fillText(String(state.score[1]), cx + 52, y + 24);

  c.fillStyle = '#7A6A5E';
  c.font = `600 10.5px ${UI_FONT}`;
  c.fillText('Race to', cx, y + 16);
  c.fillStyle = '#4A3B32';
  c.font = `800 15px ${UI_FONT}`;
  c.fillText(String(state.config.raceToPoints), cx, y + 32);

  // Top-left rally and best rally pill
  c.save();
  c.shadowColor = 'rgba(40,40,60,0.12)';
  c.shadowBlur = 6;
  c.shadowOffsetY = 2;
  c.fillStyle = 'rgba(255,253,248,0.97)';
  rr(c, 12, 12, 140, 36, 18);
  c.fill();
  c.restore();

  c.strokeStyle = '#EADFCC';
  c.lineWidth = 1;
  rr(c, 12, 12, 140, 36, 18);
  c.stroke();

  c.fillStyle = '#4A3B32';
  c.font = `700 13px ${UI_FONT}`;
  c.textAlign = 'left';
  c.fillText(`Rally ${state.rally}`, 26, 30.5);
  c.fillStyle = '#7A6A5E';
  c.font = `600 11px ${UI_FONT}`;
  c.textAlign = 'right';
  c.fillText(`Best ${state.bestRally}`, 138, 30.5);

  // Top-right pause button
  c.save();
  c.shadowColor = 'rgba(40,40,60,0.12)';
  c.shadowBlur = 6;
  c.shadowOffsetY = 2;
  c.fillStyle = hoveredButton === 'pause' ? '#FFFFFF' : 'rgba(255,253,248,0.97)';
  ell(c, HUD_PAUSE_BTN.x, HUD_PAUSE_BTN.y, HUD_PAUSE_BTN.r, HUD_PAUSE_BTN.r);
  c.fill();
  c.restore();
  c.strokeStyle = hoveredButton === 'pause' ? '#D9CBB4' : '#EADFCC';
  c.lineWidth = 1;
  ell(c, HUD_PAUSE_BTN.x, HUD_PAUSE_BTN.y, HUD_PAUSE_BTN.r, HUD_PAUSE_BTN.r);
  c.stroke();

  c.fillStyle = '#4A3B32';
  if (state.paused) {
    c.beginPath();
    c.moveTo(HUD_PAUSE_BTN.x - 5, HUD_PAUSE_BTN.y - 8);
    c.lineTo(HUD_PAUSE_BTN.x + 8, HUD_PAUSE_BTN.y);
    c.lineTo(HUD_PAUSE_BTN.x - 5, HUD_PAUSE_BTN.y + 8);
    c.closePath();
    c.fill();
  } else {
    rr(c, HUD_PAUSE_BTN.x - 6, HUD_PAUSE_BTN.y - 8, 4.5, 16, 2);
    c.fill();
    rr(c, HUD_PAUSE_BTN.x + 1.5, HUD_PAUSE_BTN.y - 8, 4.5, 16, 2);
    c.fill();
  }

  // Top-right close button
  c.save();
  c.shadowColor = 'rgba(40,40,60,0.12)';
  c.shadowBlur = 6;
  c.shadowOffsetY = 2;
  c.fillStyle = hoveredButton === 'close' ? '#FFFFFF' : 'rgba(255,253,248,0.97)';
  ell(c, HUD_CLOSE_BTN.x, HUD_CLOSE_BTN.y, HUD_CLOSE_BTN.r, HUD_CLOSE_BTN.r);
  c.fill();
  c.restore();
  c.strokeStyle = hoveredButton === 'close' ? '#D9CBB4' : '#EADFCC';
  c.lineWidth = 1;
  ell(c, HUD_CLOSE_BTN.x, HUD_CLOSE_BTN.y, HUD_CLOSE_BTN.r, HUD_CLOSE_BTN.r);
  c.stroke();

  c.strokeStyle = '#4A3B32';
  c.lineWidth = 2.4;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(HUD_CLOSE_BTN.x - 5.5, HUD_CLOSE_BTN.y - 5.5);
  c.lineTo(HUD_CLOSE_BTN.x + 5.5, HUD_CLOSE_BTN.y + 5.5);
  c.moveTo(HUD_CLOSE_BTN.x + 5.5, HUD_CLOSE_BTN.y - 5.5);
  c.lineTo(HUD_CLOSE_BTN.x - 5.5, HUD_CLOSE_BTN.y + 5.5);
  c.stroke();
}

function drawMessage(
  c: CanvasRenderingContext2D,
  big: string | null,
  small: string | null,
  y: number,
): void {
  c.save();
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineJoin = 'round';
  if (big) {
    c.font = `800 24px ${UI_FONT}`;
    c.strokeStyle = 'rgba(255,253,248,0.96)';
    c.lineWidth = 6;
    c.strokeText(big, COURT_WIDTH / 2, y);
    c.fillStyle = '#4A3B32';
    c.fillText(big, COURT_WIDTH / 2, y);
  }
  if (small) {
    c.font = `650 13.5px ${UI_FONT}`;
    c.strokeStyle = 'rgba(255,253,248,0.96)';
    c.lineWidth = 5;
    c.strokeText(small, COURT_WIDTH / 2, y + 28);
    c.fillStyle = '#6B5A4E';
    c.fillText(small, COURT_WIDTH / 2, y + 28);
  }
  c.restore();
}

export function drawBadmintonScene(
  c: CanvasRenderingContext2D,
  o: DrawBadmintonSceneOptions,
): void {
  const { state, littlePalette, bigPalette, timeSec } = o;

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
  const picFor = (role: SisterRole): CanvasImageSource | null | undefined =>
    role === 'little' ? o.pictures?.littleSister : o.pictures?.bigSister;
  drawBadmintonPlayer(
    c,
    state,
    p0,
    paletteForRole(p0.role, littlePalette, bigPalette),
    timeSec,
    picFor(p0.role),
  );
  drawBadmintonPlayer(
    c,
    state,
    p1,
    paletteForRole(p1.role, littlePalette, bigPalette),
    timeSec,
    picFor(p1.role),
  );

  drawBadmintonHud(c, state, littlePalette, bigPalette, o.hoveredButton ?? null);
  drawShuttle(c, state);

  if (state.paused) {
    if (o.showPauseMessage !== false) {
      drawMessage(c, 'Paused', 'Press P or click the court to go on', 150);
    }
  } else if (state.phase === 'over') {
    const winner = state.score[0] > state.score[1] ? 0 : 1;
    const hi = Math.max(state.score[0], state.score[1]);
    const lo = Math.min(state.score[0], state.score[1]);
    drawMessage(
      c,
      `${getPlayerName(state, state.players[winner])} wins ${hi} to ${lo}`,
      'Press L to play again',
      150,
    );
  } else if (state.phase === 'point') {
    drawMessage(c, state.msg, state.why || null, 150);
  } else if (state.banner > 0) {
    drawMessage(c, "Let's play", null, 150);
  } else if (state.phase === 'serve' && state.server === 0 && state.fresh) {
    const focused = o.focused ?? true;
    drawMessage(
      c,
      focused ? 'Press L to serve' : 'Click the court, then press L to serve',
      'K serves short, J serves a drive. A and D move.',
      150,
    );
  } else if (state.phase === 'serve' && state.server === 0) {
    drawMessage(c, null, 'Your serve: L high, K short, J drive', 122);
  }
}
