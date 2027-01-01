import {
  LITTLE_SISTER_DESIGNS,
  resolveLittleSisterColors,
  type BigSisterLook,
  type CrownKind,
  type EarStyle,
  type LittleSisterColorOverrides,
  type LittleSisterLook,
  type MarkKind,
} from '@corner-pup/core';

export interface PupPalette {
  fur: string;
  shade: string;
  ear: string;
  ear2: string;
  earIn?: string;
  earHi?: string;
  earFold?: string;
  muzzle: string;
  nose: string;
  eye: string;
  scarf: string;
  scarf2: string;
  bow?: string;
  bow2?: string;
  bowDot?: string;
  markKind?: MarkKind;
  markC?: string;
  freck?: string;
  chest?: string;
  patch?: string;
  ears?: EarStyle;
  crown?: CrownKind;
  metal?: string;
  metal2?: string;
  gem?: string;
  spark?: string;
  lash?: boolean;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function hexToRgb(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex(rgb: readonly [number, number, number]): string {
  return (
    '#' +
    rgb
      .map((v) => {
        const c = Math.round(clamp(v, 0, 255));
        return (c < 16 ? '0' : '') + c.toString(16);
      })
      .join('')
      .toUpperCase()
  );
}

export function mixHex(a: string, b: string, t: number): string {
  const x = hexToRgb(a);
  const y = hexToRgb(b);
  return rgbToHex([
    x[0] + (y[0] - x[0]) * t,
    x[1] + (y[1] - x[1]) * t,
    x[2] + (y[2] - x[2]) * t,
  ]);
}

export function hexToHsl(hex: string): [number, number, number] {
  const rgb = hexToRgb(hex).map((v) => v / 255) as [number, number, number];
  const r = rgb[0];
  const g = rgb[1];
  const b = rgb[2];
  const mx = Math.max(r, g, b);
  const mn = Math.min(r, g, b);
  const l = (mx + mn) / 2;
  let s = 0;
  let hu = 0;
  const d = mx - mn;
  if (d > 0) {
    s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    if (mx === r) {
      hu = (g - b) / d + (g < b ? 6 : 0);
    } else if (mx === g) {
      hu = (b - r) / d + 2;
    } else {
      hu = (r - g) / d + 4;
    }
    hu /= 6;
  }
  return [hu, s, l];
}

export function hslToHex(hu: number, s: number, l: number): string {
  const f = (n: number): number => {
    const k = (n + hu * 12) % 12;
    const a = s * Math.min(l, 1 - l);
    return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  };
  return rgbToHex([f(0) * 255, f(8) * 255, f(4) * 255]);
}

export function deepenHex(hex: string, dl: number): string {
  const [hu, s, l] = hexToHsl(hex);
  return hslToHex(hu, Math.min(1, s * 1.05), clamp(l - dl, 0, 1));
}

export function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function inkOn(hex: string): '#FFFFFF' | '#4A3B32' {
  const l = luminance(hex);
  const dark = luminance('#4A3B32');
  return 1.05 / (l + 0.05) >= (l + 0.05) / (dark + 0.05) ? '#FFFFFF' : '#4A3B32';
}

const littlePaletteCache = new Map<string, PupPalette>();

export function getLittleSisterPalette(
  id: LittleSisterLook,
  overrides?: LittleSisterColorOverrides,
): PupPalette {
  const meta = LITTLE_SISTER_DESIGNS[id] ?? LITTLE_SISTER_DESIGNS.rosebud;
  const resolved = resolveLittleSisterColors(meta.id, overrides);
  const key = `${meta.id}:${resolved.fur}:${resolved.ears}:${resolved.bowTie}`;
  const cached = littlePaletteCache.get(key);
  if (cached) return cached;

  const fur = resolved.fur;
  const ear = resolved.ears;
  const bow = resolved.bowTie;
  const light = mixHex(fur, '#FFFFFF', 0.8);

  const pal: PupPalette = {
    fur,
    shade: deepenHex(fur, 0.07),
    ear,
    ear2: ear,
    earIn: mixHex(mixHex(ear, '#FFFFFF', 0.42), '#F7B6C4', 0.28),
    earHi: mixHex(ear, '#FFFFFF', 0.2),
    earFold: deepenHex(ear, 0.05),
    muzzle: mixHex(fur, '#FFFFFF', 0.66),
    nose: '#4E3038',
    eye: '#2B211C',
    scarf: bow,
    scarf2: deepenHex(bow, 0.16),
    bow,
    bow2: deepenHex(bow, 0.16),
    bowDot: mixHex(bow, '#FFFFFF', 0.6),
    markKind: meta.markKind,
    markC: light,
    freck: deepenHex(ear, 0.1),
    chest: meta.markKind === 'star' || meta.markKind === 'blaze' ? light : undefined,
    ears: meta.earStyle,
    crown: meta.crownKind,
    metal: meta.metal,
    metal2: deepenHex(meta.metal, 0.22),
    gem: meta.gem,
    spark: meta.spark,
    lash: true,
  };

  littlePaletteCache.set(key, pal);
  return pal;
}

export const BIG_SISTER_PALETTES: Record<BigSisterLook, PupPalette> = {
  charcoal: {
    fur: '#686A70',
    shade: '#55575D',
    ear: '#404247',
    ear2: '#404247',
    muzzle: '#F4F0E8',
    nose: '#1F2026',
    eye: '#1C1D22',
    scarf: '#F28A7B',
    scarf2: '#D86D5E',
    chest: '#F4F0E8',
  },
  silver: {
    fur: '#C4C2BF',
    shade: '#AAA8A5',
    ear: '#6E6B68',
    ear2: '#6E6B68',
    muzzle: '#F7F5F1',
    nose: '#25262C',
    eye: '#1C1D22',
    scarf: '#B79BE0',
    scarf2: '#9A7CC8',
    patch: '#8F8C88',
  },
  hazel: {
    fur: '#C99E74',
    shade: '#B2875E',
    ear: '#6E4B33',
    ear2: '#6E4B33',
    muzzle: '#FBF3E6',
    nose: '#2A1C17',
    eye: '#1F1612',
    scarf: '#E2738F',
    scarf2: '#C95574',
    chest: '#FBF3E6',
  },
};

export function getBigSisterPalette(id: BigSisterLook): PupPalette {
  return BIG_SISTER_PALETTES[id] ?? BIG_SISTER_PALETTES.charcoal;
}
