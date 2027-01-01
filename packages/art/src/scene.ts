import type { PupPalette } from './palette.js';
import {
  clamp,
  ell,
  fitText,
  heartPath,
  rr,
  sparkle,
  TAU,
  UI_FONT,
  wrapTextBalanced,
} from './primitives.js';
import { drawRacket } from './pup.js';

export interface PetParticle {
  k: 'spark' | 'heart' | 'crumb' | 'z';
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  s?: number;
  col?: string;
}

export type PetButtonId = 'pet' | 'feed' | 'play';

export interface PetButtonSpec {
  id: PetButtonId;
  x: number;
  y: number;
  disabled?: boolean;
}

export interface SpeechBubbleBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SpeechBubbleState {
  text: string;
  age: number;
  life: number;
  box?: SpeechBubbleBox;
}

export function drawBowl(c: CanvasRenderingContext2D, x: number, y: number, amt: number): void {
  c.fillStyle = '#5FC4A3';
  c.beginPath();
  c.moveTo(x - 18, y - 12);
  c.lineTo(x + 18, y - 12);
  c.quadraticCurveTo(x + 16, y, x + 8, y);
  c.lineTo(x - 8, y);
  c.quadraticCurveTo(x - 16, y, x - 18, y - 12);
  c.closePath();
  c.fill();

  c.fillStyle = '#B07A4F';
  const n = Math.ceil(clamp(amt, 0, 1) * 6);
  for (let i = 0; i < n; i++) {
    ell(c, x - 12 + i * 5, y - 14 - (i % 2) * 2, 3.2, 2.5);
    c.fill();
  }
  c.fillStyle = '#3FA585';
  rr(c, x - 19, y - 14, 38, 4, 2);
  c.fill();
}

export function drawButtonIcon(
  c: CanvasRenderingContext2D,
  id: PetButtonId,
  x: number,
  y: number,
  pal: PupPalette,
): void {
  if (id === 'pet') {
    c.fillStyle = '#F28A9A';
    heartPath(c, x, y + 1, 7);
    c.fill();
  } else if (id === 'feed') {
    c.save();
    c.translate(x, y + 5);
    c.scale(0.55, 0.55);
    drawBowl(c, 0, 0, 1);
    c.restore();
  } else {
    c.save();
    c.translate(x - 1, y + 8);
    c.rotate(0.55);
    c.scale(0.5, 0.5);
    drawRacket(c, 0, 0, 0, pal);
    c.restore();
    c.fillStyle = '#F28A7B';
    ell(c, x + 8, y - 6, 2.6, 2.6);
    c.fill();
  }
}

export function drawParticle(c: CanvasRenderingContext2D, p: PetParticle): void {
  const a = clamp(1 - p.age / p.life, 0, 1);
  c.save();
  c.globalAlpha = a;
  if (p.k === 'spark') {
    c.globalAlpha = 0.95;
    sparkle(
      c,
      p.x,
      p.y,
      (p.s ?? 4.5) * Math.sin(Math.PI * clamp(p.age / p.life, 0, 1)),
      p.col ?? '#EDB54A',
    );
  } else if (p.k === 'heart') {
    c.fillStyle = '#F28A9A';
    heartPath(c, p.x, p.y, p.s ?? 6);
    c.fill();
  } else if (p.k === 'crumb') {
    c.fillStyle = '#B07A4F';
    ell(c, p.x, p.y, 2, 1.6);
    c.fill();
  } else {
    c.fillStyle = '#7A6A5E';
    c.font = `700 ${Math.round(15 * (p.s ?? 1))}px ${UI_FONT}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('z', p.x, p.y);
  }
  c.restore();
}

export interface DrawPetButtonsOptions {
  buttons: readonly PetButtonSpec[];
  hoverAlpha: number;
  hoveredId: PetButtonId | null;
  happy: number;
  full: number;
  petName: string;
  inward: 1 | -1;
  canvasWidth: number;
  pal: PupPalette;
}

export function drawPetButtons(c: CanvasRenderingContext2D, o: DrawPetButtonsOptions): void {
  c.save();
  c.globalAlpha = clamp(o.hoverAlpha, 0, 1);

  for (const btn of o.buttons) {
    const isHov = o.hoveredId === btn.id && !btn.disabled;
    c.save();
    if (btn.disabled) {
      c.globalAlpha *= 0.6;
    }
    c.save();
    c.shadowColor = 'rgba(40,40,60,0.14)';
    c.shadowBlur = 6;
    c.shadowOffsetY = 2;
    c.fillStyle = isHov ? '#FFFFFF' : 'rgba(255,253,248,0.97)';
    ell(c, btn.x, btn.y, 17, 17);
    c.fill();
    c.restore();

    c.lineWidth = 1;
    c.strokeStyle = '#EADFCC';
    ell(c, btn.x, btn.y, 17, 17);
    c.stroke();

    const meter = btn.id === 'pet' ? o.happy / 100 : btn.id === 'feed' ? o.full / 100 : -1;
    if (meter >= 0) {
      c.lineWidth = 3.5;
      c.lineCap = 'round';
      c.strokeStyle = 'rgba(74,59,50,0.12)';
      c.beginPath();
      c.arc(btn.x, btn.y, 21, 0, TAU);
      c.stroke();
      c.strokeStyle = meter < 0.3 ? '#F28A7B' : '#5FC4A3';
      c.beginPath();
      c.arc(btn.x, btn.y, 21, -Math.PI / 2, -Math.PI / 2 + TAU * clamp(meter, 0, 1));
      c.stroke();
    }

    drawButtonIcon(c, btn.id, btn.x, btn.y, o.pal);
    c.restore();
  }

  const name = fitText(o.petName || 'Pip', 16);
  c.font = `700 12px ${UI_FONT}`;
  const w = Math.min(o.canvasWidth - 16, c.measureText(name).width + 18);
  const feedBtn = o.buttons[1];
  const petBtn = o.buttons[0];
  if (feedBtn && petBtn) {
    const idealNx = feedBtn.x + o.inward * (28 + w / 2);
    const fitsBesideFeed = idealNx - w / 2 >= 8 && idealNx + w / 2 <= o.canvasWidth - 8;
    const nx = fitsBesideFeed ? idealNx : clamp(petBtn.x, 8 + w / 2, o.canvasWidth - 8 - w / 2);
    const ny = fitsBesideFeed ? feedBtn.y : Math.max(18, petBtn.y - 36);

    c.save();
    c.shadowColor = 'rgba(40,40,60,0.10)';
    c.shadowBlur = 4;
    c.shadowOffsetY = 1;
    c.fillStyle = 'rgba(255,253,248,0.97)';
    rr(c, nx - w / 2, ny - 10, w, 20, 10);
    c.fill();
    c.restore();

    c.strokeStyle = '#EADFCC';
    c.lineWidth = 1;
    rr(c, nx - w / 2, ny - 10, w, 20, 10);
    c.stroke();

    c.fillStyle = '#4A3B32';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(name, nx, ny + 0.5);
  }

  c.restore();
}

export interface DrawSpeechBubbleOptions {
  bubble: SpeechBubbleState;
  petX: number;
  petY: number;
  inward: 1 | -1;
  canvasWidth: number;
  isSleeping?: boolean;
  isEating?: boolean;
}

export function drawSpeechBubble(
  c: CanvasRenderingContext2D,
  o: DrawSpeechBubbleOptions,
): SpeechBubbleBox {
  const b = o.bubble;
  c.save();
  const alpha = clamp(Math.min(b.age / 0.18, (b.life - b.age) / 0.3), 0, 1);
  c.globalAlpha = alpha;
  c.font = `600 13px ${UI_FONT}`;

  const maxTextW = Math.max(120, Math.min(206, o.canvasWidth - 44));
  const lines = wrapTextBalanced(c, b.text, maxTextW);
  const lh = 17;
  let w = 0;
  for (const line of lines) {
    w = Math.max(w, c.measureText(line).width);
  }
  w += 24;
  const h = lines.length * lh + 16;

  const d = o.inward;
  const tipX = clamp(o.petX + d * 12, 24, o.canvasWidth - 24);
  const tipY = o.petY - 138 + (o.isSleeping ? 4 : 0) + (o.isEating ? 8 : 0);
  const rawBx = d < 0 ? o.petX + 34 - w : o.petX - 34;
  const bx = clamp(rawBx, 8, o.canvasWidth - 8 - w);
  const by = Math.max(8, tipY - 10 - h);

  c.save();
  c.shadowColor = 'rgba(40,40,60,0.14)';
  c.shadowBlur = 10;
  c.shadowOffsetY = 3;
  c.fillStyle = '#FFFDF8';
  rr(c, bx, by, w, h, 12);
  c.fill();
  c.restore();

  c.strokeStyle = '#EADFCC';
  c.lineWidth = 1;
  rr(c, bx, by, w, h, 12);
  c.stroke();

  const tailBaseX = clamp(tipX, bx + 16, bx + w - 16);
  c.fillStyle = '#FFFDF8';
  c.beginPath();
  c.moveTo(tailBaseX - 7, by + h - 1.5);
  c.lineTo(tipX, tipY);
  c.lineTo(tailBaseX + 7, by + h - 1.5);
  c.closePath();
  c.fill();

  c.beginPath();
  c.moveTo(tailBaseX - 7, by + h);
  c.lineTo(tipX, tipY);
  c.lineTo(tailBaseX + 7, by + h);
  c.stroke();

  c.fillStyle = '#4A3B32';
  c.textAlign = 'left';
  c.textBaseline = 'top';
  for (let i = 0; i < lines.length; i++) {
    c.fillText(lines[i]!, bx + 12, by + 8 + i * lh);
  }
  c.restore();

  const box: SpeechBubbleBox = { x: bx, y: by, w, h };
  b.box = box;
  return box;
}
