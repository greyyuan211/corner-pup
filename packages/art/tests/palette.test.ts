import { describe, expect, it } from 'vitest';
import {
  BIG_SISTER_LOOK_IDS,
  LITTLE_SISTER_LOOK_IDS,
} from '@corner-pup/core';
import {
  getBigSisterPalette,
  getLittleSisterPalette,
  inkOn,
  resolveScorePillColors,
} from '../src/index.js';

describe('princess and big sister palettes (BIB-4/BIB-6 spec)', () => {
  it('defines four distinct princess designs with unique ear, marking, and crown styles', () => {
    const palettes = LITTLE_SISTER_LOOK_IDS.map((id) => getLittleSisterPalette(id));
    expect(palettes).toHaveLength(4);
    expect(new Set(palettes.map((p) => p.ears)).size).toBe(4);
    expect(new Set(palettes.map((p) => p.markKind)).size).toBe(4);
    expect(new Set(palettes.map((p) => p.crown)).size).toBe(4);
    for (const pal of palettes) {
      expect(pal.lash).toBe(true);
      expect(pal.bow).toBeTruthy();
      expect(pal.spark).toBeTruthy();
    }
  });

  it('applies fur, ear, and bow tie color overrides while preserving design geometry', () => {
    const pal = getLittleSisterPalette('lilac', {
      fur: '#FFE0C8',
      ears: '#D9886A',
      bowTie: '#66AACC',
    });
    expect(pal.fur).toBe('#FFE0C8');
    expect(pal.ear).toBe('#D9886A');
    expect(pal.bow).toBe('#66AACC');
    expect(pal.ears).toBe('fold');
    expect(pal.crown).toBe('crown3');
    expect(pal.markKind).toBe('star');
  });

  it('provides three distinct big sister looks and readable ink contrast', () => {
    const bigs = BIG_SISTER_LOOK_IDS.map((id) => getBigSisterPalette(id));
    expect(bigs).toHaveLength(3);
    expect(new Set(bigs.map((p) => p.fur)).size).toBe(3);
    expect(inkOn('#222222')).toBe('#FFFFFF');
    expect(inkOn('#FFFDF8')).toBe('#4A3B32');
  });

  it('uses each pup scarf or bow tie for score pills and falls back to ear color when they match', () => {
    const rosebud = getLittleSisterPalette('rosebud');
    const seafoam = getLittleSisterPalette('seafoam');
    const charcoal = getBigSisterPalette('charcoal');

    // Distinct colors: Rosebud lilac bow tie vs Charcoal coral scarf
    const distinct = resolveScorePillColors('little', rosebud, charcoal);
    expect(distinct.left).toBe(rosebud.bow);
    expect(distinct.right).toBe(charcoal.scarf);

    // Matching coral colors: Seafoam coral bow tie vs Charcoal coral scarf -> falls back to Seafoam ear color
    const matchingLeftLittle = resolveScorePillColors('little', seafoam, charcoal);
    expect(matchingLeftLittle.left).toBe(seafoam.ear);
    expect(matchingLeftLittle.right).toBe(charcoal.scarf);

    const matchingRightLittle = resolveScorePillColors('big', charcoal, seafoam);
    expect(matchingRightLittle.left).toBe(charcoal.scarf);
    expect(matchingRightLittle.right).toBe(seafoam.ear);
  });
});
