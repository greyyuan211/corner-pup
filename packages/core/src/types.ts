export type LittleSisterLook = 'rosebud' | 'lilac' | 'seafoam' | 'truffle';

export type BigSisterLook = 'charcoal' | 'silver' | 'hazel';

export type Corner = 'left' | 'right';

export type TalkPace = 'quiet' | 'sometimes' | 'chatty';

export type CpuLevel = 'easy' | 'normal' | 'hard';

export type RaceToPoints = 7 | 11 | 21;

export type PlayAsSister = 'little_sister' | 'big_sister';

export type PictureSister = PlayAsSister;

export type PicturePose = 'idle' | 'happy' | 'eat' | 'play';

export type SisterOwnPictures = Partial<Record<PicturePose, string>>;

export type OwnPicturesBySister = Record<PictureSister, SisterOwnPictures>;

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

export interface GamePrefs {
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
}

export interface PersistedState {
  version: 1;
  settings: CornerPupSettings;
  needs: PetNeeds;
  stats: GameStats;
  gamePrefs: GamePrefs;
}

export type Clock = () => number;
export type RandomSource = () => number;
