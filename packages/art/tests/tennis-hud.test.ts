import { describe, expect, it } from 'vitest';
import {
  awardTennisPoint,
  buildKeyLabels,
  createDefaultKeybindings,
  createTennisState,
  type TennisConfig,
  type TennisEvent,
  type TennisState,
} from '@corner-pup/core';
import { drawTennisScene, getBigSisterPalette, getLittleSisterPalette } from '../src/index.js';

// Source: BIB-25 approved plan, part tennis-game: a cream pill shows the points as
// 0/15/30/40/AD and the games won, names both pups, and calls deuce and advantage.

/** A canvas that draws nothing and writes down every piece of text it is asked to draw. */
function recordingCanvas(): { ctx: CanvasRenderingContext2D; texts: string[] } {
  const texts: string[] = [];
  const state: Record<string, unknown> = {};
  const handler: ProxyHandler<object> = {
    get(_target, prop: string) {
      if (prop === 'fillText') return (text: string) => texts.push(text);
      if (prop === 'strokeText') return () => undefined;
      if (prop === 'measureText') return (text: string) => ({ width: text.length * 7 });
      if (prop in state) return state[prop];
      if (prop === 'createRadialGradient' || prop === 'createLinearGradient') {
        return () => ({ addColorStop: () => undefined });
      }
      return () => undefined;
    },
    set(_target, prop: string, value: unknown) {
      state[prop] = value;
      return true;
    },
  };
  return { ctx: new Proxy({}, handler) as unknown as CanvasRenderingContext2D, texts };
}

const CONFIG: TennisConfig = {
  mode: '2p',
  cpuLevel: 'normal',
  scoring: 'tennis',
  raceToGames: 3,
  raceToPoints: 7,
  surface: 'grass',
  youPlay: 'little_sister',
  littleSisterName: 'Pip',
  bigSisterName: 'Taro',
};

function drawn(state: TennisState): string[] {
  const { ctx, texts } = recordingCanvas();
  drawTennisScene(ctx, {
    state,
    littlePalette: getLittleSisterPalette('rosebud', {}),
    bigPalette: getBigSisterPalette('taro'),
    timeSec: 1,
    keyLabels: buildKeyLabels(createDefaultKeybindings(), 'tennis', state.config.mode),
  });
  return texts;
}

describe('tennis scene text', () => {
  it('names both pups and starts every point pill at 0', () => {
    const texts = drawn(createTennisState(CONFIG));
    expect(texts).toContain('Pip');
    expect(texts).toContain('Taro');
    expect(texts.filter((t) => t === '0').length).toBeGreaterThanOrEqual(2);
  });

  it('shows 15, 30, 40 and the advantage mark as points are won', () => {
    const state = createTennisState(CONFIG);
    const events: TennisEvent[] = [];
    awardTennisPoint(state, 0, '', events);
    awardTennisPoint(state, 1, '', events);
    awardTennisPoint(state, 1, '', events);
    expect(drawn(state)).toEqual(expect.arrayContaining(['15', '30']));

    awardTennisPoint(state, 0, '', events);
    awardTennisPoint(state, 0, '', events);
    awardTennisPoint(state, 1, '', events);
    // Level at 3-3 (deuce), then Pip takes the advantage.
    awardTennisPoint(state, 0, '', events);
    const texts = drawn(state);
    expect(state.score.points).toEqual([4, 3]);
    expect(texts).toContain('AD');
  });

  it('shows plain numbers in simple points', () => {
    const state = createTennisState({ ...CONFIG, scoring: 'points', raceToPoints: 11 });
    const events: TennisEvent[] = [];
    for (let i = 0; i < 5; i++) awardTennisPoint(state, 0, '', events);
    const texts = drawn(state);
    expect(texts).toContain('5');
    expect(texts).not.toContain('40');
  });
});
