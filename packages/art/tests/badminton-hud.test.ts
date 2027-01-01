import { describe, expect, it } from 'vitest';
import {
  bindKey,
  buildKeyLabels,
  createBadmintonState,
  createDefaultKeybindings,
  type BadmintonConfig,
  type BadmintonState,
} from '@corner-pup/core';
import {
  drawBadmintonScene,
  getBigSisterPalette,
  getLittleSisterPalette,
} from '../src/index.js';

// Source: BIB-25 approved plan, part badminton-2p: the score board names Player 1
// and Player 2, and the court prompts show the keys players have chosen.

interface Recorder {
  ctx: CanvasRenderingContext2D;
  texts: string[];
}

/** A canvas that draws nothing and writes down every piece of text it is asked to draw. */
function recordingCanvas(): Recorder {
  const texts: string[] = [];
  const state: Record<string, unknown> = {};
  const handler: ProxyHandler<object> = {
    get(_target, prop: string) {
      if (prop === 'fillText' || prop === 'strokeText') {
        return (text: string) => {
          if (prop === 'fillText') texts.push(text);
        };
      }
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

const CONFIG: BadmintonConfig = {
  mode: '2p',
  cpuLevel: 'normal',
  raceToPoints: 7,
  youPlay: 'little_sister',
  littleSisterName: 'Pip',
  bigSisterName: 'Taro',
};

function drawn(
  state: BadmintonState,
  keyLabels = buildKeyLabels(createDefaultKeybindings(), 'badminton', state.config.mode),
): string[] {
  const rec = recordingCanvas();
  drawBadmintonScene(rec.ctx, {
    state,
    littlePalette: getLittleSisterPalette('rosebud'),
    bigPalette: getBigSisterPalette('taro'),
    timeSec: 1,
    keyLabels,
  });
  return rec.texts;
}

describe('badminton court text', () => {
  it('labels the two scoreboard sides Player 1 and Player 2 in 2 players', () => {
    const texts = drawn(createBadmintonState(CONFIG));
    expect(texts).toContain('Player 1');
    expect(texts).toContain('Player 2');
    expect(texts).not.toContain('You');
  });

  it('labels the sides You and the computer level in 1 player', () => {
    const texts = drawn(createBadmintonState({ ...CONFIG, mode: '1p' }));
    expect(texts).toContain('You');
    expect(texts).toContain('Normal computer');
    expect(texts).not.toContain('Player 2');
  });

  it('tells the server which key serves, using the keys players chose', () => {
    const state = createBadmintonState(CONFIG);
    state.fresh = false;

    expect(drawn(state)).toContain('Player 1: press C to serve');
    expect(drawn(state)).toContain('Serve: C high, V short, B drive');

    state.server = 1;
    expect(drawn(state)).toContain('Player 2: press L to serve');

    // Player 1 moves Clear to the Q key: the prompt follows.
    const custom = bindKey(createDefaultKeybindings(), 'badminton:2p:0', 'clear', 'KeyQ').state;
    state.server = 0;
    expect(drawn(state, buildKeyLabels(custom, 'badminton', '2p'))).toContain(
      'Player 1: press Q to serve',
    );
  });

  it('shows the 1-player serve prompt with the bound keys', () => {
    const state = createBadmintonState({ ...CONFIG, mode: '1p' });
    state.banner = 0;
    const texts = drawn(state);
    expect(texts).toContain('Press L to serve');
    expect(texts).toContain('K serves short, J serves a drive. A and D move.');
  });

  it('names the pause key and the play-again keys', () => {
    const paused = createBadmintonState(CONFIG);
    paused.paused = true;
    expect(drawn(paused)).toContain('Press P or click the court to go on');

    const over = createBadmintonState(CONFIG);
    over.phase = 'over';
    over.score = [3, 7];
    const texts = drawn(over);
    expect(texts).toContain('Taro wins 7 to 3');
    expect(texts).toContain('Press C / L to play again');
  });
});
