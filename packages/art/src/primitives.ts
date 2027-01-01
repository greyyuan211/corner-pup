export const TAU = Math.PI * 2;

export const UI_FONT =
  '"Segoe UI Variable Text","Segoe UI","Microsoft YaHei UI","PingFang SC","Noto Sans CJK SC",system-ui,-apple-system,sans-serif';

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

// Ideographs, kana and full-width forms can break between any two characters.
const CJK_BREAKABLE_RE = /[\u2E80-\u9FFF\uF900-\uFAFF\uFF00-\uFFEF\u3000-\u303F]/;
// Closing punctuation stays on the line of the character before it.
const NO_LINE_START_RE = /[，。、；：？！）」』》〉】…,.;:?!)\]]/;

interface WrapToken {
  text: string;
  spaceBefore: boolean;
}

function tokenizeForWrap(text: string): WrapToken[] {
  const tokens: WrapToken[] = [];
  let word = '';
  let pendingSpace = false;
  const flushWord = () => {
    if (word) {
      tokens.push({ text: word, spaceBefore: pendingSpace });
      word = '';
      pendingSpace = false;
    }
  };
  for (const ch of text) {
    if (/\s/.test(ch)) {
      flushWord();
      if (tokens.length > 0) pendingSpace = true;
    } else if (NO_LINE_START_RE.test(ch) && !pendingSpace && (word || tokens.length > 0)) {
      if (word) {
        word += ch;
      } else {
        tokens[tokens.length - 1]!.text += ch;
      }
    } else if (CJK_BREAKABLE_RE.test(ch)) {
      flushWord();
      tokens.push({ text: ch, spaceBefore: pendingSpace });
      pendingSpace = false;
    } else {
      word += ch;
    }
  }
  flushWord();
  return tokens;
}

/**
 * Splits text into lines no wider than maxW. Words break at spaces, and
 * Chinese or Japanese text can break between characters.
 */
export function wrapText(
  c: CanvasRenderingContext2D,
  text: string,
  maxW: number,
): string[] {
  const lines: string[] = [];
  let cur = '';
  for (const token of tokenizeForWrap(text)) {
    const candidate = cur ? `${cur}${token.spaceBefore ? ' ' : ''}${token.text}` : token.text;
    if (c.measureText(candidate).width > maxW && cur) {
      lines.push(cur);
      cur = token.text;
    } else {
      cur = candidate;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

/**
 * Wraps like wrapText, then narrows the width as far as the line count allows
 * so lines come out even and no lone word or character is left on the last one.
 */
export function wrapTextBalanced(
  c: CanvasRenderingContext2D,
  text: string,
  maxW: number,
): string[] {
  const lines = wrapText(c, text, maxW);
  if (lines.length < 2) return lines;
  let lo = 1;
  let hi = Math.ceil(maxW);
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (wrapText(c, text, mid).length <= lines.length) hi = mid;
    else lo = mid + 1;
  }
  return wrapText(c, text, hi);
}

export function fitText(s: string, maxLen: number): string {
  return s.length > maxLen ? `${s.slice(0, maxLen - 1)}...` : s;
}
