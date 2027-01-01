import { describe, expect, it } from 'vitest';
import {
  hydratePersistedState,
  resolveLittleSisterColors,
} from '../src/index.js';

const HOUR_MS = 60 * 60 * 1000;
const NOW = Date.UTC(2026, 11, 31, 18, 0, 0);

describe('persisted state hydration and BIB-4 defaults', () => {
  it('uses BIB-4 preview picks as defaults when no saved state exists', () => {
    const state = hydratePersistedState(null, NOW);
    expect(state.settings.littleSisterName).toBe('Pip');
    expect(state.settings.littleSisterLook).toBe('rosebud');
    expect(resolveLittleSisterColors(state.settings.littleSisterLook, state.settings.littleSisterColors)).toEqual({
      fur: '#F8D7DE',
      ears: '#E99AAF',
      bowTie: '#B79CE6',
    });
    expect(state.settings.bigSisterName).toBe('Taro');
    expect(state.settings.bigSisterLook).toBe('taro');
    expect(state.settings.corner).toBe('right');
    expect(state.settings.talkPace).toBe('sometimes');
    expect(state.settings.startWithWindows).toBe(true);
    expect(state.gamePrefs.youPlay).toBe('little_sister');
    expect(state.gamePrefs.raceToPoints).toBe(7);
    expect(state.gamePrefs.cpuLevel).toBe('normal');
  });

  it('applies time-away drain down to 10% floor and preserves valid custom colors', () => {
    const raw = {
      version: 1,
      settings: {
        littleSisterName: 'Mochi',
        littleSisterLook: 'seafoam',
        littleSisterColors: { fur: '#abcdef', ears: 'not-a-hex', bowTie: '#112233' },
        bigSisterName: 'Maple',
        bigSisterLook: 'hazel',
        corner: 'left',
        talkPace: 'chatty',
        muted: true,
        startWithWindows: false,
      },
      needs: {
        full: 90,
        happy: 90,
        lastUpdatedAt: NOW - 10 * HOUR_MS,
      },
      stats: { bestRally: 14, wins: 3 },
    };

    const hydrated = hydratePersistedState(raw, NOW);
    expect(hydrated.settings.littleSisterName).toBe('Mochi');
    expect(hydrated.settings.littleSisterLook).toBe('seafoam');
    expect(hydrated.settings.littleSisterColors).toEqual({
      fur: '#ABCDEF',
      bowTie: '#112233',
    });
    expect(hydrated.settings.bigSisterName).toBe('Maple');
    expect(hydrated.settings.bigSisterLook).toBe('hazel');
    expect(hydrated.needs.full).toBe(10);
    expect(hydrated.needs.happy).toBe(10);
    expect(hydrated.stats).toEqual({ bestRally: 14, wins: 3 });
  });

  it('moves the retired Pepper in Charcoal big sister to Taro and keeps other names', () => {
    const retired = hydratePersistedState(
      { version: 1, settings: { bigSisterName: 'Pepper', bigSisterLook: 'charcoal' } },
      NOW,
    );
    expect(retired.settings.bigSisterName).toBe('Taro');
    expect(retired.settings.bigSisterLook).toBe('taro');

    const renamed = hydratePersistedState(
      { version: 1, settings: { bigSisterName: 'Juniper', bigSisterLook: 'charcoal' } },
      NOW,
    );
    expect(renamed.settings.bigSisterName).toBe('Juniper');
    expect(renamed.settings.bigSisterLook).toBe('taro');

    const chosenLater = hydratePersistedState(
      { version: 1, settings: { bigSisterName: 'Pepper', bigSisterLook: 'silver' } },
      NOW,
    );
    expect(chosenLater.settings.bigSisterName).toBe('Pepper');
    expect(chosenLater.settings.bigSisterLook).toBe('silver');
  });
});
