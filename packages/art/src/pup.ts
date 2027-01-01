import type {
  BigSisterLook,
  LittleSisterColorOverrides,
  LittleSisterLook,
} from '@corner-pup/core';
import {
  deepenHex,
  getBigSisterPalette,
  getLittleSisterPalette,
  mixHex,
  type PupPalette,
} from './palette.js';
import { ell, heartPath, rr, sparkle } from './primitives.js';
import type { SwingTrail } from './swing-pose.js';

export type RacketStyle = 'badminton' | 'tennis';

export type PupEyeMode = 'open' | 'wide' | 'happy' | 'closed';
export type PupMouthMode = 'w' | 'open' | 'o' | 'flat' | 'frown';

export interface DrawPupOptions {
  x: number;
  y: number;
  s?: number;
  face?: 1 | -1;
  pal: PupPalette;
  t?: number;
  bob?: number;
  wag?: number;
  eyes?: PupEyeMode;
  mouth?: PupMouthMode;
  look?: number;
  leg?: number;
  held?: boolean;
  earLift?: number;
  headDip?: number;
  squash?: number;
  tilt?: number;
  racket?: boolean;
  /** A tennis racket has a wider head than a badminton one. */
  racketStyle?: RacketStyle;
  racketAng?: number;
  /** Where the racket hand sits, relative to its resting place. */
  handDx?: number;
  handDy?: number;
  /** Frowning eyebrows, 0 to 1. */
  brows?: number;
  /** A streak behind the racket while it swings. */
  trail?: SwingTrail;
}

function drawDropEar(
  c: CanvasRenderingContext2D,
  ax: number,
  ay: number,
  side: 1 | -1,
  color: string,
  lift: number,
): void {
  c.save();
  c.translate(ax, ay);
  c.rotate(-side * (0.28 + lift));
  c.scale(side, 1);
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(-7, 0);
  c.bezierCurveTo(-10, 14, -3, 34, 7, 37);
  c.bezierCurveTo(15, 39, 17, 21, 10, 2);
  c.quadraticCurveTo(2, -6, -7, 0);
  c.closePath();
  c.fill();
  c.restore();
}

function drawFoldEar(
  c: CanvasRenderingContext2D,
  ax: number,
  ay: number,
  side: 1 | -1,
  p: PupPalette,
  lift: number,
): void {
  c.save();
  c.translate(ax, ay);
  c.rotate(side * (0.22 + lift * 0.6));
  c.scale(side, 1);
  c.fillStyle = p.ear;
  c.beginPath();
  c.moveTo(-10, 8);
  c.quadraticCurveTo(-10, -10, -4, -21);
  c.lineTo(7, -22);
  c.quadraticCurveTo(12, -8, 11, 8);
  c.closePath();
  c.fill();

  c.fillStyle = p.earIn ?? p.ear;
  c.beginPath();
  c.moveTo(-5, 6);
  c.quadraticCurveTo(-5, -7, -1, -15);
  c.lineTo(4, -15.5);
  c.quadraticCurveTo(7, -6, 6, 6);
  c.closePath();
  c.fill();

  c.fillStyle = p.earFold ?? p.ear;
  c.beginPath();
  c.moveTo(-5, -20);
  c.quadraticCurveTo(1, -27, 8, -22);
  c.quadraticCurveTo(15, -17, 17, -7);
  c.quadraticCurveTo(7, -12, -5, -20);
  c.closePath();
  c.fill();
  c.restore();
}

function drawRoundEar(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  p: PupPalette,
  lift: number,
): void {
  const yy = y - lift * 5;
  c.fillStyle = p.ear;
  ell(c, x, yy, 11.5, 11);
  c.fill();
  c.fillStyle = p.earIn ?? p.ear;
  ell(c, x, yy - 1, 6.5, 6);
  c.fill();
}

function drawPuffEar(
  c: CanvasRenderingContext2D,
  side: 1 | -1,
  p: PupPalette,
  lift: number,
): void {
  const pts: ReadonlyArray<readonly [number, number, number]> =
    side < 0
      ? [
          [-30, -20, 9],
          [-36, -9, 9.5],
          [-39, 3, 9],
          [-37, 14, 8],
        ]
      : [
          [29, -22, 9],
          [34, -11, 9.5],
          [37, 1, 9],
          [35, 12, 8],
        ];
  const anchor = pts[0]!;
  c.save();
  c.translate(anchor[0], anchor[1]);
  c.rotate(-side * lift * 0.7);
  c.translate(-anchor[0], -anchor[1]);
  for (const [px, py, pr] of pts) {
    c.fillStyle = p.ear;
    ell(c, px, py, pr, pr);
    c.fill();
  }
  for (const [px, py, pr] of pts) {
    c.fillStyle = p.earHi ?? p.ear;
    ell(c, px - 2, py - 2.5, pr * 0.42, pr * 0.36);
    c.fill();
  }
  c.restore();
}

function drawEarsBack(c: CanvasRenderingContext2D, p: PupPalette, lift: number, sw: number): void {
  const st = p.ears ?? 'drop';
  if (st === 'drop') {
    drawDropEar(c, -25, -22, -1, p.ear, lift + sw);
  } else if (st === 'fold') {
    drawFoldEar(c, -21, -22, -1, p, lift + sw);
    drawFoldEar(c, 23, -24, 1, p, lift - sw);
  } else if (st === 'round') {
    drawRoundEar(c, -25, -24, p, lift);
    drawRoundEar(c, 26, -26, p, lift);
  } else if (st === 'puff') {
    drawPuffEar(c, -1, p, lift + sw);
  }
}

function drawEarsFront(c: CanvasRenderingContext2D, p: PupPalette, lift: number, sw: number): void {
  const st = p.ears ?? 'drop';
  if (st === 'drop') {
    drawDropEar(c, 25, -24, 1, p.ear2, lift - sw);
  } else if (st === 'puff') {
    drawPuffEar(c, 1, p, lift - sw);
  }
}

function crownPath(c: CanvasRenderingContext2D, pts: ReadonlyArray<readonly [number, number]>): void {
  const first = pts[0]!;
  c.beginPath();
  c.moveTo(first[0], first[1]);
  for (let i = 1; i < pts.length; i++) {
    const pt = pts[i]!;
    c.lineTo(pt[0], pt[1]);
  }
}

function drawPearl(c: CanvasRenderingContext2D, x: number, y: number, r: number, p: PupPalette): void {
  c.fillStyle = '#FFFDF8';
  ell(c, x, y, r, r);
  c.fill();
  c.strokeStyle = p.metal2 ?? '#B5A99A';
  c.lineWidth = 0.8;
  c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.95)';
  ell(c, x - r * 0.35, y - r * 0.35, r * 0.3, r * 0.3);
  c.fill();
}

export function drawCrown(c: CanvasRenderingContext2D, p: PupPalette): void {
  const k = p.crown;
  if (!k) return;
  const metal = p.metal ?? '#E9C25C';
  const metal2 = p.metal2 ?? deepenHex(metal, 0.22);
  const gem = p.gem ?? '#F27C9E';

  c.save();
  c.lineJoin = 'round';
  c.lineCap = 'round';

  if (k === 'tiara') {
    c.beginPath();
    c.moveTo(-15, -29);
    c.quadraticCurveTo(-14, -36, -10, -37);
    c.quadraticCurveTo(-6, -36, -4, -38);
    c.quadraticCurveTo(0, -47, 2, -49);
    c.quadraticCurveTo(4, -47, 8, -38);
    c.quadraticCurveTo(10, -36, 14, -37);
    c.quadraticCurveTo(18, -36, 19, -28);
    c.quadraticCurveTo(2, -36.5, -15, -29);
    c.closePath();
    c.fillStyle = metal;
    c.fill();
    c.strokeStyle = metal2;
    c.lineWidth = 1.2;
    c.stroke();
    c.fillStyle = gem;
    heartPath(c, 2, -39.5, 3.6);
    c.fill();
    c.fillStyle = '#FFFFFF';
    ell(c, -10, -33.5, 1.5, 1.5);
    c.fill();
    ell(c, 14, -33, 1.5, 1.5);
    c.fill();
  } else if (k === 'crown3' || k === 'crown5') {
    let pts: ReadonlyArray<readonly [number, number]>;
    let tips: ReadonlyArray<readonly [number, number, number]>;
    if (k === 'crown3') {
      pts = [
        [-11, -30.5],
        [-13, -45],
        [-4.5, -38],
        [2, -50],
        [8.5, -38],
        [17, -45],
        [15, -29.5],
      ];
      tips = [
        [-13, -45, 2.3],
        [2, -50, 2.6],
        [17, -45, 2.3],
      ];
    } else {
      c.translate(6, -31);
      c.rotate(0.2);
      c.translate(-6, 31);
      pts = [
        [-8, -30.5],
        [-10, -41],
        [-4, -36],
        [-1, -44],
        [3, -37],
        [6, -47],
        [9, -37],
        [13, -44],
        [16, -36],
        [22, -41],
        [20, -29.5],
      ];
      tips = [
        [-10, -41, 1.7],
        [-1, -44, 1.8],
        [6, -47, 2.1],
        [13, -44, 1.8],
        [22, -41, 1.7],
      ];
    }
    crownPath(c, pts);
    const a = pts[0]!;
    const b = pts[pts.length - 1]!;
    c.quadraticCurveTo((a[0] + b[0]) / 2, -35.5, a[0], a[1]);
    c.closePath();
    c.fillStyle = metal;
    c.fill();
    c.strokeStyle = metal2;
    c.lineWidth = 1.2;
    c.stroke();
    for (const [tx, ty, tr] of tips) {
      drawPearl(c, tx, ty, tr, p);
    }
    c.fillStyle = gem;
    ell(c, (a[0] + b[0]) / 2, -34.2, 2.4, 2.2);
    c.fill();
    c.strokeStyle = deepenHex(gem, 0.18);
    c.lineWidth = 0.8;
    c.stroke();
  } else if (k === 'pearls') {
    const pearls: Array<[number, number, number]> = [];
    for (let j = 0; j < 7; j++) {
      const x = -13 + j * 5;
      const s = Math.sin((Math.PI * j) / 6);
      pearls.push([x, -30.5 - 9.5 * s + (j === 0 || j === 6 ? 0.6 : 0), 2.3 + 1.1 * s]);
    }
    c.strokeStyle = '#D8BE86';
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(pearls[0]![0], pearls[0]![1]);
    for (let j = 1; j < pearls.length; j++) {
      c.lineTo(pearls[j]![0], pearls[j]![1]);
    }
    c.stroke();
    c.fillStyle = gem;
    c.beginPath();
    c.moveTo(2, -53);
    c.quadraticCurveTo(6.2, -47, 2, -43.2);
    c.quadraticCurveTo(-2.2, -47, 2, -53);
    c.closePath();
    c.fill();
    c.strokeStyle = deepenHex(gem, 0.18);
    c.lineWidth = 0.8;
    c.stroke();
    for (const [px, py, pr] of pearls) {
      drawPearl(c, px, py, pr, p);
    }
  }
  c.restore();
}

export function drawBowTie(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  p: PupPalette,
): void {
  const bow = p.bow ?? p.scarf;
  const bow2 = p.bow2 ?? p.scarf2;
  const bowDot = p.bowDot ?? mixHex(bow, '#FFFFFF', 0.6);

  c.save();
  c.translate(x, y);
  c.fillStyle = bow;
  c.beginPath();
  c.moveTo(0, 0);
  c.quadraticCurveTo(-5, -9, -13, -8);
  c.quadraticCurveTo(-16, 0, -13, 8);
  c.quadraticCurveTo(-5, 9, 0, 0);
  c.closePath();
  c.fill();

  c.beginPath();
  c.moveTo(0, 0);
  c.quadraticCurveTo(5, -9, 13, -8);
  c.quadraticCurveTo(16, 0, 13, 8);
  c.quadraticCurveTo(5, 9, 0, 0);
  c.closePath();
  c.fill();

  c.strokeStyle = bow2;
  c.lineWidth = 1;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(-4, -2);
  c.quadraticCurveTo(-8, -3, -11, -5);
  c.moveTo(-4, 2);
  c.quadraticCurveTo(-8, 3, -11, 5);
  c.moveTo(4, -2);
  c.quadraticCurveTo(8, -3, 11, -5);
  c.moveTo(4, 2);
  c.quadraticCurveTo(8, 3, 11, 5);
  c.stroke();

  c.fillStyle = bowDot;
  ell(c, -9, -1, 1.5, 1.5);
  c.fill();
  ell(c, 9, -1, 1.5, 1.5);
  c.fill();
  ell(c, -11.5, 2.5, 1.2, 1.2);
  c.fill();
  ell(c, 11.5, 2.5, 1.2, 1.2);
  c.fill();

  c.fillStyle = bow2;
  rr(c, -3.6, -4.6, 7.2, 9.2, 3);
  c.fill();
  c.restore();
}

export function drawRacket(
  c: CanvasRenderingContext2D,
  hx: number,
  hy: number,
  ang: number,
  p: Pick<PupPalette, 'scarf2' | 'fur'>,
  style: RacketStyle = 'badminton',
): void {
  if (style === 'tennis') {
    drawTennisRacket(c, hx, hy, ang, p);
    return;
  }
  c.save();
  c.translate(hx, hy);
  c.rotate(ang);
  c.strokeStyle = '#8A7766';
  c.lineWidth = 3;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(0, 4);
  c.lineTo(0, -30);
  c.stroke();

  c.save();
  c.translate(0, -45);
  ell(c, 0, 0, 11, 15);
  c.fillStyle = 'rgba(255,255,255,0.6)';
  c.fill();
  c.save();
  ell(c, 0, 0, 11, 15);
  c.clip();
  c.strokeStyle = 'rgba(70,60,60,0.32)';
  c.lineWidth = 0.8;
  for (let i = -12; i <= 12; i += 4) {
    c.beginPath();
    c.moveTo(i, -16);
    c.lineTo(i, 16);
    c.stroke();
    c.beginPath();
    c.moveTo(-12, i);
    c.lineTo(12, i);
    c.stroke();
  }
  c.restore();
  ell(c, 0, 0, 11, 15);
  c.strokeStyle = p.scarf2;
  c.lineWidth = 3;
  c.stroke();
  c.restore();

  c.fillStyle = p.fur;
  ell(c, 0, 0, 6.5, 6);
  c.fill();
  c.restore();
}

/** A wider, rounder head on a longer handle, with a wrapped grip. */
function drawTennisRacket(
  c: CanvasRenderingContext2D,
  hx: number,
  hy: number,
  ang: number,
  p: Pick<PupPalette, 'scarf2' | 'fur'>,
): void {
  const rx = 15.5;
  const ry = 18;
  const cy = -46;
  c.save();
  c.translate(hx, hy);
  c.rotate(ang);

  c.strokeStyle = '#8A7766';
  c.lineWidth = 3;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(0, 4);
  c.lineTo(0, cy + ry - 2);
  c.stroke();
  c.strokeStyle = p.scarf2;
  c.lineWidth = 4.4;
  c.beginPath();
  c.moveTo(0, 3);
  c.lineTo(0, -15);
  c.stroke();

  c.save();
  c.translate(0, cy);
  ell(c, 0, 0, rx, ry);
  c.fillStyle = 'rgba(255,255,255,0.55)';
  c.fill();
  c.save();
  ell(c, 0, 0, rx, ry);
  c.clip();
  c.strokeStyle = 'rgba(70,60,60,0.36)';
  c.lineWidth = 0.8;
  for (let i = -16; i <= 16; i += 4.5) {
    c.beginPath();
    c.moveTo(i, -ry - 1);
    c.lineTo(i, ry + 1);
    c.stroke();
    c.beginPath();
    c.moveTo(-rx - 1, i);
    c.lineTo(rx + 1, i);
    c.stroke();
  }
  c.restore();
  ell(c, 0, 0, rx, ry);
  c.strokeStyle = p.scarf2;
  c.lineWidth = 3.4;
  c.stroke();
  c.restore();

  c.fillStyle = p.fur;
  ell(c, 0, -2, 6.5, 6);
  c.fill();
  c.restore();
}

function drawEyes(c: CanvasRenderingContext2D, o: DrawPupOptions, p: PupPalette): void {
  const mode = o.eyes ?? 'open';
  const look = (o.look ?? 0) * 2;
  c.fillStyle = p.eye;
  c.strokeStyle = p.eye;
  c.lineWidth = 3;
  c.lineCap = 'round';
  const xs = [-8, 18] as const;
  const ey = -4;

  for (let i = 0; i < 2; i++) {
    const x = xs[i]! + look;
    if (mode === 'open' || mode === 'wide') {
      const r = mode === 'wide' ? 5.8 : 4.7;
      ell(c, x, ey, r, r * 1.12);
      c.fill();
      c.fillStyle = '#FFFFFF';
      const hi = mode === 'wide' ? 2.2 : 1.6;
      ell(c, x - 1.5, ey - 2, hi, hi);
      c.fill();
      c.fillStyle = p.eye;
      if (p.lash) {
        const dx = i === 0 ? -1 : 1;
        c.lineWidth = 1.7;
        c.beginPath();
        c.moveTo(x + dx * r * 0.62, ey - r * 0.86);
        c.lineTo(x + dx * (r + 2.2), ey - r - 2.6);
        c.moveTo(x + dx * r * 0.92, ey - r * 0.34);
        c.lineTo(x + dx * (r + 3.2), ey - r * 0.62);
        c.stroke();
        c.lineWidth = 3;
      }
    } else if (mode === 'happy') {
      c.beginPath();
      c.arc(x, ey + 2.5, 5, Math.PI * 1.12, Math.PI * 1.88);
      c.stroke();
    } else {
      c.beginPath();
      c.arc(x, ey - 2, 4.6, Math.PI * 0.15, Math.PI * 0.85);
      c.stroke();
    }
  }
}

function drawMouth(c: CanvasRenderingContext2D, o: DrawPupOptions, p: PupPalette): void {
  const m = o.mouth ?? 'w';
  c.strokeStyle = p.eye;
  c.lineWidth = 2;
  c.lineCap = 'round';
  if (m === 'w') {
    c.beginPath();
    c.moveTo(7, 12);
    c.quadraticCurveTo(10, 16, 13, 12);
    c.quadraticCurveTo(16, 16, 19, 12);
    c.stroke();
  } else if (m === 'open') {
    c.fillStyle = '#8E3A48';
    ell(c, 13, 14.5, 4.4, 4.8);
    c.fill();
    c.fillStyle = '#F08A98';
    ell(c, 13, 17, 2.8, 2);
    c.fill();
  } else if (m === 'o') {
    c.fillStyle = '#8E3A48';
    ell(c, 13, 14, 2.8, 3.2);
    c.fill();
  } else if (m === 'frown') {
    c.beginPath();
    c.moveTo(7.5, 16);
    c.quadraticCurveTo(13, 10.5, 18.5, 16);
    c.stroke();
  } else {
    c.beginPath();
    c.moveTo(8.5, 13.5);
    c.lineTo(17.5, 13.5);
    c.stroke();
  }
}

function drawBrows(c: CanvasRenderingContext2D, amount: number, p: PupPalette): void {
  c.strokeStyle = p.eye;
  c.lineWidth = 2.6;
  c.lineCap = 'round';
  c.globalAlpha = Math.min(1, amount);
  c.beginPath();
  c.moveTo(-15, -14);
  c.lineTo(-2, -9.5);
  c.moveTo(25, -14);
  c.lineTo(12, -9.5);
  c.stroke();
  c.globalAlpha = 1;
}

function drawSwingTrail(c: CanvasRenderingContext2D, trail: SwingTrail): void {
  const a0 = trail.fromAng - Math.PI / 2;
  const a1 = trail.toAng - Math.PI / 2;
  const slash = trail.kind === 'slash';
  const reach = slash ? 60 : 56;
  const ccw = a1 < a0;
  c.save();
  c.lineCap = 'round';
  c.globalAlpha = Math.max(0, Math.min(1, trail.alpha));
  c.strokeStyle = slash ? 'rgba(242,138,123,0.4)' : 'rgba(245,214,150,0.5)';
  c.lineWidth = slash ? 13 : 11;
  c.beginPath();
  c.arc(0, 0, reach, a0, a1, ccw);
  c.stroke();
  c.strokeStyle = slash ? '#F28A7B' : '#FFF1C9';
  c.lineWidth = slash ? 5 : 4;
  c.beginPath();
  c.arc(0, 0, reach + 1, a0, a1, ccw);
  c.stroke();
  c.restore();
}

export function drawPup(c: CanvasRenderingContext2D, o: DrawPupOptions): void {
  const p = o.pal;
  const t = o.t ?? 0;
  const s = o.s ?? 1;
  const face = o.face ?? 1;
  const bob = o.bob ?? 0;

  c.save();
  c.translate(o.x, o.y);
  c.scale(s * face, s);
  if (o.tilt) c.rotate(o.tilt);
  const sq = o.squash ?? 0;
  c.scale(1 + sq * 0.14, 1 - sq * 0.14);

  const wag = Math.sin(t * (o.wag ?? 5)) * 0.55;
  c.save();
  c.translate(-26, -30 + bob * 0.5);
  c.rotate(-0.45 + wag);
  c.strokeStyle = p.shade;
  c.lineWidth = 8;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(0, 0);
  c.quadraticCurveTo(-13, -4, -14, -20);
  c.stroke();
  c.restore();

  const lp = o.leg ?? 0;
  const l1 = o.held ? 5 : -Math.max(0, Math.sin(lp)) * 6;
  const l2 = o.held ? 7 : -Math.max(0, -Math.sin(lp)) * 6;
  c.fillStyle = p.markKind === 'blaze' && p.markC ? p.markC : p.shade;
  ell(c, -12, -6 + l1, 8, 7);
  c.fill();
  ell(c, 13, -6 + l2, 8, 7);
  c.fill();

  c.fillStyle = p.fur;
  ell(c, 0, -30 + bob, 29, 26);
  c.fill();

  if (p.chest) {
    c.fillStyle = p.chest;
    ell(c, 9, -26 + bob, 14, 17);
    c.fill();
  }
  if (p.patch) {
    c.fillStyle = p.patch;
    ell(c, -11, -17 + bob, 9, 6.5, 0.25);
    c.fill();
  }
  if (p.markKind === 'heart' && p.markC) {
    c.fillStyle = p.markC;
    heartPath(c, -12, -24 + bob, 6.5);
    c.fill();
  }
  c.fillStyle = p.fur;
  ell(c, -21, -28 + bob, 7, 6);
  c.fill();

  if (p.bow) {
    drawBowTie(c, 11, -41 + bob, p);
  } else {
    c.fillStyle = p.scarf;
    c.beginPath();
    c.moveTo(-22, -50 + bob);
    c.quadraticCurveTo(4, -38 + bob, 28, -50 + bob);
    c.lineTo(26, -43 + bob);
    c.quadraticCurveTo(4, -30 + bob, -20, -43 + bob);
    c.closePath();
    c.fill();
    c.fillStyle = p.scarf2;
    c.beginPath();
    c.moveTo(9, -41 + bob);
    c.lineTo(20, -27 + bob);
    c.lineTo(1, -31 + bob);
    c.closePath();
    c.fill();
  }

  const hb = bob * 1.2 + (o.headDip ?? 0);
  c.save();
  c.translate(4, -80 + hb);
  const lift = o.earLift ?? 0;
  const sw = Math.sin(t * 2.1) * 0.04;
  drawEarsBack(c, p, lift, sw);

  c.fillStyle = p.fur;
  ell(c, 0, 0, 38, 33);
  c.fill();

  if (p.markKind === 'blaze' && p.markC) {
    c.fillStyle = p.markC;
    c.beginPath();
    c.moveTo(5.5, -27);
    c.quadraticCurveTo(9.5, -15, 13.5, 3);
    c.lineTo(0.5, 3);
    c.quadraticCurveTo(2.5, -15, 5.5, -27);
    c.closePath();
    c.fill();
  }

  if (p.markKind === 'star' && p.markC) {
    c.save();
    c.translate(4, -18);
    c.rotate(-0.1);
    c.fillStyle = p.markC;
    c.beginPath();
    for (let si = 0; si < 10; si++) {
      const sr = si % 2 ? 2.4 : 5.6;
      const sa = -Math.PI / 2 + (si * Math.PI) / 5;
      c.lineTo(Math.cos(sa) * sr, Math.sin(sa) * sr);
    }
    c.closePath();
    c.fill();
    c.restore();
  }

  c.fillStyle = p.muzzle;
  ell(c, 10, 12, 19, 13);
  c.fill();

  drawEarsFront(c, p, lift, sw);

  c.fillStyle = 'rgba(255,128,140,0.42)';
  ell(c, -17, 9, 6.5, 3.6);
  c.fill();
  ell(c, 31, 9, 6, 3.4);
  c.fill();

  if (p.markKind === 'freckles' && p.freck) {
    c.fillStyle = p.freck;
    const freckles: ReadonlyArray<readonly [number, number]> = [
      [-21, 6],
      [-17.5, 4.2],
      [-14.5, 6.6],
      [28, 5.6],
      [31.5, 3.8],
      [34, 6.4],
    ];
    for (const [fx, fy] of freckles) {
      ell(c, fx, fy, 1.15, 1.15);
      c.fill();
    }
  }

  drawEyes(c, o, p);

  c.fillStyle = p.nose;
  ell(c, 13, 5, 5.4, 3.9);
  c.fill();
  c.fillStyle = 'rgba(255,255,255,0.5)';
  ell(c, 11.5, 3.8, 1.5, 1);
  c.fill();

  if (o.brows) drawBrows(c, o.brows, p);
  drawMouth(c, o, p);
  drawCrown(c, p);
  c.restore();

  if (o.racket) {
    const hx = 20 + (o.handDx ?? 0);
    const hy = -40 + bob + (o.handDy ?? 0);
    if (o.trail) {
      c.save();
      c.translate(hx, hy);
      drawSwingTrail(c, o.trail);
      c.restore();
    }
    drawRacket(c, hx, hy, o.racketAng ?? 0.35, p, o.racketStyle);
  } else {
    c.fillStyle = p.fur;
    ell(c, 21, -28 + bob, 7, 6);
    c.fill();
  }
  c.restore();
}

export function drawHeadIcon(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  p: PupPalette,
): void {
  c.save();
  c.translate(x, y);
  const st = p.ears ?? 'drop';
  c.fillStyle = p.ear;
  if (st === 'fold') {
    for (const s of [-1, 1] as const) {
      c.beginPath();
      c.moveTo(s * r * 0.3, -r * 0.7);
      c.lineTo(s * r * 0.88, -r * 1.12);
      c.lineTo(s * r * 0.98, -r * 0.2);
      c.closePath();
      c.fill();
    }
  } else if (st === 'round') {
    ell(c, -r * 0.7, -r * 0.66, r * 0.38, r * 0.38);
    c.fill();
    ell(c, r * 0.7, -r * 0.66, r * 0.38, r * 0.38);
    c.fill();
  } else if (st === 'puff') {
    for (const s of [-1, 1] as const) {
      ell(c, s * r * 0.92, -r * 0.12, r * 0.34, r * 0.34);
      c.fill();
      ell(c, s * r * 0.98, r * 0.34, r * 0.32, r * 0.32);
      c.fill();
    }
  } else {
    ell(c, -r * 0.86, r * 0.12, r * 0.36, r * 0.66, 0.32);
    c.fill();
    c.fillStyle = p.ear2;
    ell(c, r * 0.86, r * 0.12, r * 0.36, r * 0.66, -0.32);
    c.fill();
  }

  c.fillStyle = p.fur;
  ell(c, 0, 0, r, r * 0.9);
  c.fill();
  c.fillStyle = p.muzzle;
  ell(c, 0, r * 0.36, r * 0.5, r * 0.34);
  c.fill();
  c.fillStyle = p.eye;
  ell(c, -r * 0.38, -r * 0.08, r * 0.13, r * 0.15);
  c.fill();
  ell(c, r * 0.38, -r * 0.08, r * 0.13, r * 0.15);
  c.fill();
  c.fillStyle = p.nose;
  ell(c, 0, r * 0.24, r * 0.15, r * 0.11);
  c.fill();

  if (p.crown) {
    c.beginPath();
    c.moveTo(-r * 0.42, -r * 0.74);
    c.lineTo(-r * 0.5, -r * 1.2);
    c.lineTo(-r * 0.2, -r * 0.98);
    c.lineTo(0, -r * 1.32);
    c.lineTo(r * 0.2, -r * 0.98);
    c.lineTo(r * 0.5, -r * 1.2);
    c.lineTo(r * 0.42, -r * 0.74);
    c.closePath();
    c.fillStyle = p.metal ?? '#E9C25C';
    c.fill();
    c.strokeStyle = p.metal2 ?? '#B08F38';
    c.lineWidth = Math.max(0.8, r * 0.08);
    c.lineJoin = 'round';
    c.stroke();
  }
  c.restore();
}

const TILE_SPARKS: ReadonlyArray<readonly [number, number, number]> = [
  [24, 28, 5],
  [128, 20, 4],
  [134, 62, 3.2],
  [16, 70, 2.8],
];

export function drawDesignTile(
  c: CanvasRenderingContext2D,
  designId: LittleSisterLook,
  overrides?: LittleSisterColorOverrides,
): void {
  const tw = 150;
  const th = 124;
  c.clearRect(0, 0, tw, th);
  const pal = getLittleSisterPalette(designId, overrides);
  const g = c.createRadialGradient(tw / 2, 64, 6, tw / 2, 64, 58);
  g.addColorStop(0, mixHex(pal.fur, '#FFFFFF', 0.55));
  g.addColorStop(1, 'rgba(255,253,248,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, tw, th);
  c.fillStyle = 'rgba(40,40,50,0.13)';
  ell(c, 72, 117, 30, 5);
  c.fill();
  drawPup(c, {
    x: 72,
    y: 116,
    s: 0.78,
    face: 1,
    pal,
    t: 0.6,
    bob: 0,
    wag: 4,
    eyes: 'open',
    mouth: 'w',
    look: 0,
  });
  for (const [sx, sy, sr] of TILE_SPARKS) {
    sparkle(c, sx, sy, sr, pal.spark ?? '#EDB54A');
  }
}

export function drawBigSisterTile(
  c: CanvasRenderingContext2D,
  lookId: BigSisterLook,
): void {
  const tw = 120;
  const th = 110;
  c.clearRect(0, 0, tw, th);
  const pal = getBigSisterPalette(lookId);
  const g = c.createRadialGradient(tw / 2, 58, 4, tw / 2, 58, 48);
  g.addColorStop(0, mixHex(pal.fur, '#FFFFFF', 0.72));
  g.addColorStop(1, 'rgba(255,253,248,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, tw, th);
  c.fillStyle = 'rgba(40,40,50,0.13)';
  ell(c, 64, 102, 26, 4.5);
  c.fill();
  drawPup(c, {
    x: 64,
    y: 101,
    s: 0.72,
    face: -1,
    pal,
    t: 0.6,
    bob: 0,
    wag: 4,
    eyes: 'open',
    mouth: 'w',
    look: 0,
    racket: true,
    racketAng: 0.85,
  });
}
