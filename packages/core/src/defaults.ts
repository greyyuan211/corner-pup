import { createDefaultKeybindings } from './keybindings.js';
import type {
  BigSisterLook,
  CornerPupSettings,
  GamePrefs,
  GameId,
  GameStats,
  Language,
  LittleSisterDesignMeta,
  LittleSisterLook,
  PersistedState,
  PetNeeds,
  TennisPrefs,
} from './types.js';

export const LITTLE_SISTER_DESIGNS: Record<LittleSisterLook, LittleSisterDesignMeta> = {
  rosebud: {
    id: 'rosebud',
    label: 'Rosebud',
    description: 'Blush pink, gold tiara, lilac bow tie and a heart on her hip',
    recommended: true,
    fur: '#F8D7DE',
    ears: '#E99AAF',
    bowTie: '#B79CE6',
    earStyle: 'drop',
    markKind: 'heart',
    crownKind: 'tiara',
    metal: '#E9C25C',
    gem: '#F27C9E',
    spark: '#EDB54A',
  },
  lilac: {
    id: 'lilac',
    label: 'Lilac',
    description: 'Lavender, folded ears, silver crown, mint bow tie and a star on her brow',
    fur: '#DCD3F1',
    ears: '#A898D8',
    bowTie: '#8FD6BE',
    earStyle: 'fold',
    markKind: 'star',
    crownKind: 'crown3',
    metal: '#CDD3DE',
    gem: '#8FD6BE',
    spark: '#9E8FD9',
  },
  seafoam: {
    id: 'seafoam',
    label: 'Seafoam',
    description: 'Soft mint, round ears, pearl tiara, coral bow tie and freckles',
    fur: '#CDECE0',
    ears: '#93D0BB',
    bowTie: '#F59A8C',
    earStyle: 'round',
    markKind: 'freckles',
    crownKind: 'pearls',
    metal: '#FBF6EE',
    gem: '#F59A8C',
    spark: '#F08F80',
  },
  truffle: {
    id: 'truffle',
    label: 'Truffle',
    description: 'Mocha, curly ears, rose-gold crown, butter bow tie and cream socks',
    fur: '#BE9583',
    ears: '#8E6858',
    bowTie: '#F5D27A',
    earStyle: 'puff',
    markKind: 'blaze',
    crownKind: 'crown5',
    metal: '#EDB39C',
    gem: '#F28AA0',
    spark: '#E9A23B',
  },
};

export const LITTLE_SISTER_LOOK_IDS: readonly LittleSisterLook[] = [
  'rosebud',
  'lilac',
  'seafoam',
  'truffle',
];

export const BIG_SISTER_LOOK_IDS: readonly BigSisterLook[] = [
  'taro',
  'silver',
  'hazel',
];

export const LITTLE_SISTER_PRESET_NAMES = ['Pip', 'Bean', 'Mochi'] as const;
export const BIG_SISTER_PRESET_NAMES = ['Taro', 'Juniper', 'Maple'] as const;

export const MAX_NAME_LENGTH = 16;

export const DEFAULT_SETTINGS: CornerPupSettings = {
  littleSisterName: 'Pip',
  littleSisterLook: 'rosebud',
  littleSisterColors: {},
  bigSisterName: 'Taro',
  bigSisterLook: 'taro',
  corner: 'right',
  talkPace: 'sometimes',
  muted: false,
  startWithWindows: true,
  language: 'en',
};

export const DEFAULT_GAME_PREFS: GamePrefs = {
  mode: '2p',
  cpuLevel: 'normal',
  raceToPoints: 7,
  youPlay: 'little_sister',
};

export const DEFAULT_STATS: GameStats = {
  bestRally: 0,
  wins: 0,
};

/** The game Pip's Play button opens on a first launch. */
export const DEFAULT_ACTIVE_GAME: GameId = 'tennis';

export const DEFAULT_TENNIS_PREFS: TennisPrefs = {
  mode: '2p',
  cpuLevel: 'normal',
  scoring: 'tennis',
  raceToGames: 3,
  raceToPoints: 7,
  surface: 'grass',
  youPlay: 'little_sister',
};

export const DEFAULT_TENNIS_STATS: GameStats = {
  bestRally: 0,
  wins: 0,
};

export function createDefaultNeeds(nowMs: number): PetNeeds {
  return {
    full: 76,
    happy: 80,
    lastUpdatedAt: nowMs,
  };
}

export function createDefaultState(
  nowMs: number,
  language: Language = DEFAULT_SETTINGS.language,
): PersistedState {
  return {
    version: 1,
    settings: {
      ...DEFAULT_SETTINGS,
      littleSisterColors: {},
      language,
    },
    needs: createDefaultNeeds(nowMs),
    stats: { ...DEFAULT_STATS },
    gamePrefs: { ...DEFAULT_GAME_PREFS },
    keybindings: createDefaultKeybindings(),
    activeGame: DEFAULT_ACTIVE_GAME,
    tennisPrefs: { ...DEFAULT_TENNIS_PREFS },
    tennisStats: { ...DEFAULT_TENNIS_STATS },
  };
}
