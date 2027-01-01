import { describe, expect, it } from 'vitest';
import {
  bindKey,
  buildKeyLabels,
  createDefaultKeybindings,
  hydratePersistedState,
  isBindableKeyCode,
  isGroupAtStart,
  keyEventCode,
  keyLabel,
  keyRefusal,
  resetKeyGroup,
  resolveKeyCode,
  sanitizeKeybindings,
  STARTING_KEYS,
} from '../src/index.js';

// Source: BIB-25 approved plan, part badminton-2p: players set their own keys,
// 1-player starting keys stay A/D W S J K L, 2-player Player 1 uses A/D W S C V B
// and Player 2 the arrows with J K L.

const NOW = Date.UTC(2026, 11, 31, 18, 0, 0);

describe('starting keys', () => {
  it('match the approved plan for 1 player and 2 players', () => {
    expect(STARTING_KEYS['badminton:1p:0']).toEqual({
      left: 'KeyA',
      right: 'KeyD',
      jump: 'KeyW',
      dive: 'KeyS',
      smash: 'KeyJ',
      drop: 'KeyK',
      clear: 'KeyL',
    });
    expect(STARTING_KEYS['badminton:2p:0']).toEqual({
      left: 'KeyA',
      right: 'KeyD',
      jump: 'KeyW',
      dive: 'KeyS',
      clear: 'KeyC',
      drop: 'KeyV',
      smash: 'KeyB',
    });
    expect(STARTING_KEYS['badminton:2p:1']).toEqual({
      left: 'ArrowLeft',
      right: 'ArrowRight',
      jump: 'ArrowUp',
      dive: 'ArrowDown',
      smash: 'KeyJ',
      drop: 'KeyK',
      clear: 'KeyL',
    });
  });

  it('send each physical key to the right player and action', () => {
    const keys = createDefaultKeybindings();
    expect(resolveKeyCode(keys, 'badminton', '1p', 'KeyJ')).toEqual({
      type: 'action',
      player: 0,
      action: 'smash',
    });
    expect(resolveKeyCode(keys, 'badminton', '2p', 'KeyB')).toEqual({
      type: 'action',
      player: 0,
      action: 'smash',
    });
    expect(resolveKeyCode(keys, 'badminton', '2p', 'KeyJ')).toEqual({
      type: 'action',
      player: 1,
      action: 'smash',
    });
    expect(resolveKeyCode(keys, 'badminton', '2p', 'ArrowDown')).toEqual({
      type: 'action',
      player: 1,
      action: 'dive',
    });
    expect(resolveKeyCode(keys, 'badminton', '2p', 'KeyQ')).toBeNull();
  });

  it('keep the arrows as extra 1-player keys only while 1-player keys are unchanged', () => {
    const keys = createDefaultKeybindings();
    expect(resolveKeyCode(keys, 'badminton', '1p', 'ArrowUp')).toEqual({
      type: 'action',
      player: 0,
      action: 'jump',
    });
    // In 2 players the arrows belong to Player 2, not to an alternate.
    expect(resolveKeyCode(keys, 'badminton', '2p', 'ArrowUp')).toEqual({
      type: 'action',
      player: 1,
      action: 'jump',
    });

    const changed = bindKey(keys, 'badminton:1p:0', 'jump', 'Space').state;
    expect(isGroupAtStart(changed, 'badminton:1p:0')).toBe(false);
    expect(resolveKeyCode(changed, 'badminton', '1p', 'ArrowUp')).toBeNull();
    expect(resolveKeyCode(changed, 'badminton', '1p', 'Space')).toEqual({
      type: 'action',
      player: 0,
      action: 'jump',
    });
  });
});

describe('changing a key', () => {
  it('swaps two actions when the new key is already taken, so no key fires twice', () => {
    const keys = createDefaultKeybindings();
    // Player 1 (2 players) takes Player 2's J for Smash: Player 2's Smash gets B.
    const result = bindKey(keys, 'badminton:2p:0', 'clear', 'KeyJ');
    expect(result.status).toBe('swapped');
    expect(result.swappedWith).toEqual({ group: 'badminton:2p:1', action: 'smash' });
    expect(result.state['badminton:2p:0']?.['clear']).toBe('KeyJ');
    expect(result.state['badminton:2p:1']?.['smash']).toBe('KeyC');

    // The 2-player groups together must not repeat a key.
    const twoPlayer = [result.state['badminton:2p:0']!, result.state['badminton:2p:1']!].flatMap(
      (g) => Object.values(g),
    );
    expect(new Set(twoPlayer).size).toBe(twoPlayer.length);

    // The input is left as it was.
    expect(keys['badminton:2p:0']?.['clear']).toBe('KeyC');
  });

  it('swaps inside one player when two of their actions trade keys', () => {
    const result = bindKey(createDefaultKeybindings(), 'badminton:1p:0', 'smash', 'KeyK');
    expect(result.status).toBe('swapped');
    expect(result.state['badminton:1p:0']?.['smash']).toBe('KeyK');
    expect(result.state['badminton:1p:0']?.['drop']).toBe('KeyJ');
  });

  it('binds a free key and leaves an unchanged key alone', () => {
    const keys = createDefaultKeybindings();
    const bound = bindKey(keys, 'badminton:1p:0', 'dive', 'Space');
    expect(bound.status).toBe('bound');
    expect(bound.state['badminton:1p:0']?.['dive']).toBe('Space');

    const same = bindKey(keys, 'badminton:1p:0', 'dive', 'KeyS');
    expect(same.status).toBe('unchanged');
    expect(same.state).toBe(keys);
  });

  it('refuses Esc, Tab, Windows and function keys, and codes it does not know', () => {
    const keys = createDefaultKeybindings();
    for (const code of ['Escape', 'Tab', 'MetaLeft', 'OSRight', 'F5', 'ControlLeft', 'AltLeft']) {
      const result = bindKey(keys, 'badminton:1p:0', 'jump', code);
      expect(result.status).toBe('reserved');
      expect(result.state).toBe(keys);
      expect(keyRefusal(code)).toBe('reserved');
    }
    for (const code of ['Process', 'Unidentified', '', 'KeyWW']) {
      expect(bindKey(keys, 'badminton:1p:0', 'jump', code).status).toBe('unknown');
    }
    expect(isBindableKeyCode('KeyQ')).toBe(true);
    expect(isBindableKeyCode('ShiftLeft')).toBe(true);
    expect(isBindableKeyCode('Escape')).toBe(false);
  });

  it('lets P pause until a player binds it, and Esc always pauses', () => {
    const keys = createDefaultKeybindings();
    expect(resolveKeyCode(keys, 'badminton', '1p', 'KeyP')).toEqual({ type: 'pause' });
    expect(resolveKeyCode(keys, 'badminton', '1p', 'Escape')).toEqual({ type: 'pause' });
    expect(buildKeyLabels(keys, 'badminton', '1p').pause).toBe('P');

    const bound = bindKey(keys, 'badminton:1p:0', 'smash', 'KeyP').state;
    expect(resolveKeyCode(bound, 'badminton', '1p', 'KeyP')).toEqual({
      type: 'action',
      player: 0,
      action: 'smash',
    });
    expect(resolveKeyCode(bound, 'badminton', '1p', 'Escape')).toEqual({ type: 'pause' });
    expect(buildKeyLabels(bound, 'badminton', '1p').pause).toBe('Esc');
  });

  it('resets one group to its starting keys without leaving a key on two actions', () => {
    let keys = createDefaultKeybindings();
    keys = bindKey(keys, 'badminton:2p:1', 'smash', 'KeyC').state; // takes Player 1's Clear key
    expect(keys['badminton:2p:0']?.['clear']).toBe('KeyJ');

    const reset = resetKeyGroup(keys, 'badminton:2p:0');
    expect(isGroupAtStart(reset, 'badminton:2p:0')).toBe(true);
    const twoPlayer = [reset['badminton:2p:0']!, reset['badminton:2p:1']!].flatMap((g) =>
      Object.values(g),
    );
    expect(new Set(twoPlayer).size).toBe(twoPlayer.length);
    expect(reset['badminton:2p:1']?.['smash']).toBe('KeyJ');
  });
});

describe('saved keys', () => {
  it('round trip through the saved state file', () => {
    let keys = createDefaultKeybindings();
    keys = bindKey(keys, 'badminton:1p:0', 'dive', 'Space').state;
    keys = bindKey(keys, 'badminton:2p:1', 'jump', 'KeyI').state;

    const state = hydratePersistedState(
      JSON.parse(JSON.stringify({ ...hydratePersistedState(null, NOW), keybindings: keys })),
      NOW,
    );
    expect(state.keybindings).toEqual(keys);
    expect(state.keybindings['badminton:1p:0']?.['dive']).toBe('Space');
  });

  it('load a v0.1.0 state file, which has no keys and no player count, on the starting keys', () => {
    const v010 = {
      version: 1,
      settings: { littleSisterName: 'Pip', language: 'en' },
      needs: { full: 70, happy: 70, lastUpdatedAt: NOW },
      stats: { bestRally: 12, wins: 4 },
      gamePrefs: { cpuLevel: 'hard', raceToPoints: 11, youPlay: 'big_sister' },
    };
    const state = hydratePersistedState(v010, NOW);
    expect(state.keybindings).toEqual(createDefaultKeybindings());
    // A player who was playing the computer keeps playing the computer.
    expect(state.gamePrefs).toEqual({
      mode: '1p',
      cpuLevel: 'hard',
      raceToPoints: 11,
      youPlay: 'big_sister',
    });
    expect(state.stats).toEqual({ bestRally: 12, wins: 4 });
  });

  it('start a first launch on the preview picks: 2 players, Normal, race to 7, Pip on the left', () => {
    const state = hydratePersistedState(null, NOW);
    expect(state.gamePrefs).toEqual({
      mode: '2p',
      cpuLevel: 'normal',
      raceToPoints: 7,
      youPlay: 'little_sister',
    });
  });

  it('repair a hand-edited file: bad codes keep the starting key and a clash is swapped', () => {
    const saved = {
      'badminton:1p:0': { jump: 'Escape', dive: 'KeyK', smash: 42, bogus: 'KeyZ' },
      'badminton:2p:1': 'not a group',
      'not-a-group': { left: 'KeyQ' },
    };
    const keys = sanitizeKeybindings(saved);
    expect(keys['badminton:1p:0']?.['jump']).toBe('KeyW');
    expect(keys['badminton:1p:0']?.['dive']).toBe('KeyK');
    expect(keys['badminton:1p:0']?.['drop']).toBe('KeyS');
    expect(keys['badminton:1p:0']?.['smash']).toBe('KeyJ');
    expect(keys['badminton:2p:1']).toEqual(STARTING_KEYS['badminton:2p:1']);
    expect(keys['not-a-group']).toBeUndefined();
    expect(sanitizeKeybindings('junk')).toEqual(createDefaultKeybindings());
    expect(sanitizeKeybindings(null)).toEqual(createDefaultKeybindings());
  });

  it('seed from the custom_keys a preview sends, even when it lists only a few keys', () => {
    const customKeys = { 'badminton:2p:0': { smash: 'KeyN', clear: 'KeyM' } };
    const keys = sanitizeKeybindings(customKeys);
    expect(keys['badminton:2p:0']?.['smash']).toBe('KeyN');
    expect(keys['badminton:2p:0']?.['clear']).toBe('KeyM');
    expect(keys['badminton:2p:0']?.['left']).toBe('KeyA');
    expect(keys['badminton:1p:0']).toEqual(STARTING_KEYS['badminton:1p:0']);
  });
});

describe('key labels', () => {
  it('show the printed letter of the player\'s own layout when the browser gives one', () => {
    // A French keyboard prints Z where a US one prints W, and Q where a US one prints A.
    const azerty = new Map([
      ['KeyW', 'z'],
      ['KeyA', 'q'],
    ]);
    expect(keyLabel('KeyW', azerty)).toBe('Z');
    expect(keyLabel('KeyA', azerty)).toBe('Q');
    expect(keyLabel('KeyD', azerty)).toBe('D');
    expect(keyLabel('KeyW')).toBe('W');
    expect(keyLabel('ArrowLeft', azerty)).toBe('←');
    expect(keyLabel('Space')).toBe('Space');
  });

  it('list the bound keys per player', () => {
    const labels = buildKeyLabels(createDefaultKeybindings(), 'badminton', '2p');
    expect(labels.players).toHaveLength(2);
    expect(labels.players[0]).toEqual({
      left: 'A',
      right: 'D',
      jump: 'W',
      dive: 'S',
      clear: 'C',
      drop: 'V',
      smash: 'B',
      hit: '',
    });
    expect(labels.players[1]?.jump).toBe('↑');
    expect(buildKeyLabels(createDefaultKeybindings(), 'badminton', '1p').players).toHaveLength(1);
  });

  it('use the typed character only when a key event carries no code', () => {
    expect(keyEventCode({ code: 'KeyA', key: 'ㄇ' })).toBe('KeyA');
    expect(keyEventCode({ code: '', key: 'a' })).toBe('KeyA');
    expect(keyEventCode({ code: 'Unidentified', key: 'L' })).toBe('KeyL');
    expect(keyEventCode({ code: '', key: 'Process' })).toBeNull();
  });
});
