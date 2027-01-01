export const TAU = Math.PI * 2;

export const UI_FONT =
  '"Segoe UI Variable Text","Segoe UI",system-ui,-apple-system,sans-serif';

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function ell(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  rot = 0,
): void {
  c.beginPath();
  c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, TAU);
}

export function rr(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + rad, y);
  c.arcTo(x + w, y, x + w, y + h, rad);
  c.arcTo(x + w, y + h, x, y + h, rad);
  c.arcTo(x, y + h, x, y, rad);
  c.arcTo(x, y, x + w, y, rad);
  c.closePath();
}

export function heartPath(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  s: number,
): void {
  c.beginPath();
  c.moveTo(x, y + 0.8 * s);
  c.bezierCurveTo(x - 1.25 * s, y, x - 0.9 * s, y - 1.05 * s, x, y - 0.42 * s);
  c.bezierCurveTo(x + 0.9 * s, y - 1.05 * s, x + 1.25 * s, y, x, y + 0.8 * s);
  c.closePath();
}

export function sparkle(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  col: string,
): void {
  if (r <= 0.05) return;
  c.beginPath();
  c.moveTo(x, y - r);
  c.quadraticCurveTo(x + r * 0.16, y - r * 0.16, x + r, y);
  c.quadraticCurveTo(x + r * 0.16, y + r * 0.16, x, y + r);
  c.quadraticCurveTo(x - r * 0.16, y + r * 0.16, x - r, y);
  c.quadraticCurveTo(x - r * 0.16, y - r * 0.16, x, y - r);
  c.closePath();
  c.fillStyle = col;
  c.fill();
  c.fillStyle = 'rgba(255,255,255,0.92)';
  ell(c, x, y, r * 0.2, r * 0.2);
  c.fill();
}

export function wrapText(
  c: CanvasRenderingContext2D,
  text: string,
  maxW: number,
): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const word of words) {
    const candidate = cur ? `${cur} ${word}` : word;
    if (c.measureText(candidate).width > maxW && cur) {
      lines.push(cur);
      cur = word;
    } else {
      cur = candidate;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

export function fitText(s: string, maxLen: number): string {
  return s.length > maxLen ? `${s.slice(0, maxLen - 1)}...` : s;
}
