export type LittleSisterLook = 'rosebud' | 'lilac' | 'seafoam' | 'truffle';

export type BigSisterLook = 'taro' | 'silver' | 'hazel';

export type Corner = 'left' | 'right';

export type TalkPace = 'quiet' | 'sometimes' | 'chatty';

export type CpuLevel = 'easy' | 'normal' | 'hard';

export type RaceToPoints = 7 | 11 | 21;

export type PlayAsSister = 'little_sister' | 'big_sister';

export type Language = 'en' | 'zh';

/** One person against the computer, or two people on one keyboard. */
export type GameMode = '1p' | '2p';

export type EarStyle = 'drop' | 'fold' | 'round' | 'puff';

export type MarkKind = 'heart' | 'star' | 'freckles' | 'blaze';

export type CrownKind = 'tiara' | 'crown3' | 'pearls' | 'crown5';

export interface LittleSisterColors {
  fur: string;
  ears: string;
  bowTie: string;
}

export interface LittleSisterColorOverrides {
  fur?: string;
  ears?: string;
  bowTie?: string;
}

export interface LittleSisterDesignMeta {
  id: LittleSisterLook;
  label: string;
  description: string;
  recommended?: boolean;
  fur: string;
  ears: string;
  bowTie: string;
  earStyle: EarStyle;
  markKind: MarkKind;
  crownKind: CrownKind;
  metal: string;
  gem: string;
  spark: string;
}

export interface PetNeeds {
  full: number;
  happy: number;
  lastUpdatedAt: number;
}

export type PetMood = 'happy' | 'hungry' | 'content' | 'sleepy';

export type TimeOfDay = 'morning' | 'afternoon' | 'evening' | 'night';

export type TalkCategory =
  | TimeOfDay
  | 'any'
  | 'hungry'
  | 'petted'
  | 'boop'
  | 'eat'
  | 'full'
  | 'wake'
  | 'dropped';

export interface MannersState {
  isLocked: boolean;
  idleSeconds: number;
  isFullscreenAppActive: boolean;
}

export interface GameStats {
  bestRally: number;
  wins: number;
}

/** The two games that share the bottom-strip overlay. */
export type GameId = 'badminton' | 'tennis';

/** Real tennis counting (15, 30, 40, games) or a plain race to a score. */
export type TennisScoring = 'tennis' | 'points';

export type RaceToGames = 1 | 3 | 6;

export type TennisSurface = 'grass' | 'clay' | 'hard';

export interface TennisPrefs {
  mode: GameMode;
  cpuLevel: CpuLevel;
  scoring: TennisScoring;
  raceToGames: RaceToGames;
  raceToPoints: RaceToPoints;
  surface: TennisSurface;
  youPlay: PlayAsSister;
}

export interface GamePrefs {
  mode: GameMode;
  cpuLevel: CpuLevel;
  raceToPoints: RaceToPoints;
  youPlay: PlayAsSister;
}

export interface CornerPupSettings {
  littleSisterName: string;
  littleSisterLook: LittleSisterLook;
  littleSisterColors: LittleSisterColorOverrides;
  bigSisterName: string;
  bigSisterLook: BigSisterLook;
  corner: Corner;
  talkPace: TalkPace;
  muted: boolean;
  startWithWindows: boolean;
  language: Language;
}

export interface PersistedState {
  version: 1;
  settings: CornerPupSettings;
  needs: PetNeeds;
  stats: GameStats;
  gamePrefs: GamePrefs;
  keybindings: KeybindingsState;
  /** The game Pip's Play button opens. */
  activeGame: GameId;
  tennisPrefs: TennisPrefs;
  tennisStats: GameStats;
}

/**
 * Player-set keys, as KeyboardEvent.code values. Each key names one group of
 * actions: a game, its mode and a player, such as 'badminton:2p:1'.
 */
export type KeybindingsState = Record<string, Record<string, string>>;

export type Clock = () => number;
export type RandomSource = () => number;
