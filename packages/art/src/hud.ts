/**
 * The scoreboard, rally pill, round buttons and court messages that every
 * racket game draws the same way. Badminton uses them now, and the next game
 * draws on the same cream pills so the games look like one family.
 */
import { COURT_WIDTH, type SisterRole } from '@corner-pup/core';
import { hexToRgb, inkOn, type PupPalette } from './palette.js';
import { ell, fitText, rr, UI_FONT } from './primitives.js';
import { drawHeadIcon } from './pup.js';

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

function pillShadow(c: CanvasRenderingContext2D, blur: number): void {
  c.shadowColor = 'rgba(40,40,60,0.14)';
  c.shadowBlur = blur;
  c.shadowOffsetY = 2;
}

export interface ScoreboardSide {
  name: string;
  /** The small line under the name, such as "Player 1" or "Normal computer". */
  caption: string;
  score: string;
  palette: PupPalette;
}

export interface ScoreboardPillOptions {
  left: ScoreboardSide;
  right: ScoreboardSide;
  colors: ScorePillColors;
  /** The small word above the middle number, such as "Race to". */
  centerLabel: string;
  centerValue: string;
}

/** The cream pill at the top middle: both pups, their names and their scores. */
export function drawScoreboardPill(c: CanvasRenderingContext2D, o: ScoreboardPillOptions): void {
  const cx = COURT_WIDTH / 2;
  const y = 10;
  const w = 452;
  const h = 46;

  c.save();
  pillShadow(c, 8);
  c.fillStyle = 'rgba(255,253,248,0.97)';
  rr(c, cx - w / 2, y, w, h, 23);
  c.fill();
  c.restore();

  c.strokeStyle = '#EADFCC';
  c.lineWidth = 1;
  rr(c, cx - w / 2, y, w, h, 23);
  c.stroke();

  drawHeadIcon(c, cx - w / 2 + 25, y + h / 2 + 1, 13, o.left.palette);
  drawHeadIcon(c, cx + w / 2 - 25, y + h / 2 + 1, 13, o.right.palette);

  c.textBaseline = 'middle';
  c.fillStyle = '#4A3B32';
  c.font = `700 13px ${UI_FONT}`;
  c.textAlign = 'left';
  c.fillText(fitText(o.left.name, 11), cx - w / 2 + 46, y + 17);
  c.textAlign = 'right';
  c.fillText(fitText(o.right.name, 11), cx + w / 2 - 46, y + 17);

  c.fillStyle = '#7A6A5E';
  c.font = `600 11px ${UI_FONT}`;
  c.textAlign = 'left';
  c.fillText(o.left.caption, cx - w / 2 + 46, y + 32);
  c.textAlign = 'right';
  c.fillText(o.right.caption, cx + w / 2 - 46, y + 32);

  c.fillStyle = o.colors.left;
  rr(c, cx - 74, y + 7, 44, 32, 10);
  c.fill();
  c.fillStyle = o.colors.right;
  rr(c, cx + 30, y + 7, 44, 32, 10);
  c.fill();

  c.font = `800 20px ${UI_FONT}`;
  c.textAlign = 'center';
  c.fillStyle = o.colors.leftInk;
  c.fillText(o.left.score, cx - 52, y + 24);
  c.fillStyle = o.colors.rightInk;
  c.fillText(o.right.score, cx + 52, y + 24);

  c.fillStyle = '#7A6A5E';
  c.font = `600 10.5px ${UI_FONT}`;
  c.fillText(o.centerLabel, cx, y + 16);
  c.fillStyle = '#4A3B32';
  c.font = `800 15px ${UI_FONT}`;
  c.fillText(o.centerValue, cx, y + 32);
}

/** The top-left pill with the current and the best rally. */
export function drawRallyPill(
  c: CanvasRenderingContext2D,
  rallyText: string,
  bestText: string,
): void {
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

  c.textBaseline = 'middle';
  c.fillStyle = '#4A3B32';
  c.font = `700 13px ${UI_FONT}`;
  c.textAlign = 'left';
  c.fillText(rallyText, 26, 30.5);
  c.fillStyle = '#7A6A5E';
  c.font = `600 11px ${UI_FONT}`;
  c.textAlign = 'right';
  c.fillText(bestText, 138, 30.5);
}

function drawRoundButton(
  c: CanvasRenderingContext2D,
  btn: { x: number; y: number; r: number },
  hovered: boolean,
): void {
  c.save();
  c.shadowColor = 'rgba(40,40,60,0.12)';
  c.shadowBlur = 6;
  c.shadowOffsetY = 2;
  c.fillStyle = hovered ? '#FFFFFF' : 'rgba(255,253,248,0.97)';
  ell(c, btn.x, btn.y, btn.r, btn.r);
  c.fill();
  c.restore();
  c.strokeStyle = hovered ? '#D9CBB4' : '#EADFCC';
  c.lineWidth = 1;
  ell(c, btn.x, btn.y, btn.r, btn.r);
  c.stroke();
}

/** The round pause and close buttons at the top right. */
export function drawHudCircleButtons(
  c: CanvasRenderingContext2D,
  hovered: 'pause' | 'close' | null,
  paused: boolean,
): void {
  drawRoundButton(c, HUD_PAUSE_BTN, hovered === 'pause');
  c.fillStyle = '#4A3B32';
  if (paused) {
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

  drawRoundButton(c, HUD_CLOSE_BTN, hovered === 'close');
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

/** A big line with an optional small line under it, centered over the court. */
export function drawCourtMessage(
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
