import { describe, expect, it } from 'vitest';
import {
  bindKey,
  buildKeyLabels,
  createDefaultKeybindings,
  createDefaultState,
  getUiStrings,
  hydratePersistedState,
  isGroupAtStart,
  keyGroupsFor,
  mergeTennisPrefs,
  resolveKeyCode,
  STARTING_KEYS,
} from '../src/index.js';

// Source: BIB-25 approved plan, part tennis-game: 1P tennis keys A/D W V B with the
// arrows and L K J as extras while unchanged; 2P Player 1 A/D W V B, Player 2 the
// arrows with L and K; tennis settings and stats saved beside the v0.1.0 state;
// English and Chinese strings.

const NOW = Date.UTC(2027, 0, 1, 18, 0, 0);

describe('tennis keys', () => {
  it('start on the keys the plan names', () => {
    expect(STARTING_KEYS['tennis:1p:0']).toEqual({
      left: 'KeyA',
      right: 'KeyD',
      jump: 'KeyW',
      hit: 'KeyV',
      smash: 'KeyB',
    });
    expect(STARTING_KEYS['tennis:2p:0']).toEqual(STARTING_KEYS['tennis:1p:0']);
    expect(STARTING_KEYS['tennis:2p:1']).toEqual({
      left: 'ArrowLeft',
      right: 'ArrowRight',
      jump: 'ArrowUp',
      hit: 'KeyL',
      smash: 'KeyK',
    });
  });

  it('send each physical key to the right player and action', () => {
    const keys = createDefaultKeybindings();
    expect(resolveKeyCode(keys, 'tennis', '1p', 'KeyV')).toEqual({
      type: 'action',
      player: 0,
      action: 'hit',
    });
    expect(resolveKeyCode(keys, 'tennis', '2p', 'KeyB')).toEqual({
      type: 'action',
      player: 0,
      action: 'smash',
    });
    expect(resolveKeyCode(keys, 'tennis', '2p', 'KeyL')).toEqual({
      type: 'action',
      player: 1,
      action: 'hit',
    });
    expect(resolveKeyCode(keys, 'tennis', '2p', 'KeyK')).toEqual({
      type: 'action',
      player: 1,
      action: 'smash',
    });
    // Tennis has no dive key, and a badminton-only key does nothing in tennis.
    expect(resolveKeyCode(keys, 'tennis', '2p', 'KeyS')).toBeNull();
    expect(resolveKeyCode(keys, 'tennis', '2p', 'Escape')).toEqual({ type: 'pause' });
  });

  it('keep the arrows, L, K and J as extra 1-player keys only while the 1-player keys are unchanged', () => {
    const keys = createDefaultKeybindings();
    expect(resolveKeyCode(keys, 'tennis', '1p', 'ArrowLeft')).toEqual({
      type: 'action',
      player: 0,
      action: 'left',
    });
    expect(resolveKeyCode(keys, 'tennis', '1p', 'KeyL')).toEqual({
      type: 'action',
      player: 0,
      action: 'hit',
    });
    expect(resolveKeyCode(keys, 'tennis', '1p', 'KeyK')).toEqual({
      type: 'action',
      player: 0,
      action: 'smash',
    });
    expect(resolveKeyCode(keys, 'tennis', '1p', 'KeyJ')).toEqual({
      type: 'action',
      player: 0,
      action: 'smash',
    });

    const changed = bindKey(keys, 'tennis:1p:0', 'hit', 'Space').state;
    expect(isGroupAtStart(changed, 'tennis:1p:0')).toBe(false);
    expect(resolveKeyCode(changed, 'tennis', '1p', 'KeyL')).toBeNull();
    expect(resolveKeyCode(changed, 'tennis', '1p', 'KeyJ')).toBeNull();
    expect(resolveKeyCode(changed, 'tennis', '1p', 'Space')?.type).toBe('action');
  });

  it('swap with a taken key inside tennis without touching badminton keys', () => {
    const keys = createDefaultKeybindings();
    const result = bindKey(keys, 'tennis:2p:0', 'hit', 'KeyL');
    expect(result.status).toBe('swapped');
    expect(result.swappedWith).toEqual({ group: 'tennis:2p:1', action: 'hit' });
    expect(result.state['tennis:2p:1']?.['hit']).toBe('KeyV');
    expect(result.state['badminton:2p:1']).toEqual(keys['badminton:2p:1']);
  });

  it('list the tennis actions for each player and leave the badminton ones blank', () => {
    const labels = buildKeyLabels(createDefaultKeybindings(), 'tennis', '2p');
    expect(labels.players).toHaveLength(2);
    expect(labels.players[0]).toMatchObject({ left: 'A', right: 'D', jump: 'W', hit: 'V', smash: 'B' });
    expect(labels.players[0]?.dive).toBe('');
    expect(labels.players[1]).toMatchObject({ left: '←', jump: '↑', hit: 'L', smash: 'K' });
    expect(keyGroupsFor('tennis', '1p').map((g) => g.actions)).toEqual([
      ['left', 'right', 'jump', 'hit', 'smash'],
    ]);
  });
});

describe('saved tennis settings', () => {
  it('start a first launch on tennis with the preview picks', () => {
    const state = hydratePersistedState(null, NOW);
    expect(state.activeGame).toBe('tennis');
    expect(state.tennisPrefs).toEqual({
      mode: '2p',
      cpuLevel: 'normal',
      scoring: 'tennis',
      raceToGames: 3,
      raceToPoints: 7,
      surface: 'grass',
      youPlay: 'little_sister',
    });
    expect(state.tennisStats).toEqual({ bestRally: 0, wins: 0 });
    expect(createDefaultState(NOW).activeGame).toBe('tennis');
  });

  it('keep a player who saved badminton settings on badminton', () => {
    const v010 = {
      version: 1,
      settings: { littleSisterName: 'Pip', language: 'en' },
      stats: { bestRally: 12, wins: 4 },
      gamePrefs: { mode: '1p', cpuLevel: 'hard', raceToPoints: 11, youPlay: 'big_sister' },
    };
    const state = hydratePersistedState(v010, NOW);
    expect(state.activeGame).toBe('badminton');
    expect(state.stats).toEqual({ bestRally: 12, wins: 4 });
    expect(state.gamePrefs.raceToPoints).toBe(11);
    expect(state.tennisPrefs.scoring).toBe('tennis');
  });

  it('round trip through the saved file and repair bad values', () => {
    const base = hydratePersistedState(null, NOW);
    const saved = JSON.parse(
      JSON.stringify({
        ...base,
        activeGame: 'badminton',
        tennisPrefs: { ...base.tennisPrefs, mode: '1p', scoring: 'points', raceToGames: 6, surface: 'clay' },
        tennisStats: { bestRally: 9, wins: 2 },
      }),
    );
    const loaded = hydratePersistedState(saved, NOW);
    expect(loaded.activeGame).toBe('badminton');
    expect(loaded.tennisPrefs).toMatchObject({
      mode: '1p',
      scoring: 'points',
      raceToGames: 6,
      surface: 'clay',
    });
    expect(loaded.tennisStats).toEqual({ bestRally: 9, wins: 2 });

    const broken = hydratePersistedState(
      {
        ...saved,
        activeGame: 'golf',
        tennisPrefs: { mode: 'solo', scoring: 'golf', raceToGames: 4, surface: 'ice', raceToPoints: 9 },
      },
      NOW,
    );
    expect(broken.tennisPrefs).toEqual(base.tennisPrefs);
    expect(broken.activeGame).not.toBe('golf');
  });

  it('merge a change into the tennis prefs and keep the rest', () => {
    const prefs = hydratePersistedState(null, NOW).tennisPrefs;
    expect(mergeTennisPrefs(prefs, { surface: 'hard' })).toEqual({ ...prefs, surface: 'hard' });
    expect(mergeTennisPrefs(prefs, { raceToGames: 5 as never })).toEqual(prefs);
  });
});

describe('tennis words', () => {
  it('name the game and its keys in English and Chinese', () => {
    const en = getUiStrings('en');
    const zh = getUiStrings('zh');
    expect(en.game.tennis).toBe('Tennis');
    expect(zh.game.tennis).toBe('网球');
    expect(en.tennis.keys.hit).toBe('Hit');
    expect(zh.tennis.keys.hit).toBe('击球');
    expect(en.tennis.surfaces).toEqual({ grass: 'Grass', clay: 'Clay', hard: 'Hard' });
    expect(en.tennis.advantage('Pip')).toBe('Advantage Pip');
  });
});
