import type {
  BadmintonInputState,
  CpuLevel,
  GameId,
  GameMode,
  KeyAction,
  KeyLabels,
  Language,
  MatchPhase,
  PersistedState,
  PlayAsSister,
  RaceToGames,
  RaceToPoints,
  TennisScoring,
  TennisSurface,
  UiStrings,
} from '@corner-pup/core';
import type { PupPalette } from '@corner-pup/art';
import type { GameResultPayload } from '../../shared/ipc.js';
import type { GameAudio } from './sound.js';

/** What a game needs from the window around it. */
export interface RuntimeEnv {
  app: () => PersistedState;
  audio: GameAudio;
  /** Saves a best rally or a win. */
  record: (payload: GameResultPayload) => void;
}

/** The settings the pause card shows, for whichever game is on. */
export interface PrefsView {
  mode: GameMode;
  cpuLevel: CpuLevel;
  youPlay: PlayAsSister;
  raceToPoints: RaceToPoints;
  /** Tennis only. */
  scoring?: TennisScoring;
  raceToGames?: RaceToGames;
  surface?: TennisSurface;
}

export interface DrawInput {
  ctx: CanvasRenderingContext2D;
  timeSec: number;
  focused: boolean;
  hoveredButton: 'pause' | 'close' | null;
  keyLabels: KeyLabels;
  language: Language;
  littlePalette: PupPalette;
  bigPalette: PupPalette;
}

export type HeldKeys = readonly [BadmintonInputState, BadmintonInputState];

/** One game behind the shared overlay: its state, its rules and its drawing. */
export interface GameRuntime {
  readonly id: GameId;
  /** Dotted UI string paths for the window title and the canvas label. */
  readonly titlePath: string;
  readonly courtLabelPath: string;
  mode(): GameMode;
  paused(): boolean;
  phase(): MatchPhase;
  setPaused(paused: boolean): void;
  togglePaused(): boolean;
  newMatch(fresh: boolean): void;
  /** Takes the saved settings. Returns true when the match started over. */
  sync(app: PersistedState): boolean;
  prefs(app: PersistedState): PrefsView;
  wins(app: PersistedState): number;
  /** Advances the game by one physics step. */
  step(dt: number, keys: HeldKeys): void;
  /** Runs a key press that is not a move key. */
  act(player: 0 | 1, action: KeyAction, keys: HeldKeys): void;
  /** The keys to list in the pause card, as pairs of a name and its caps. */
  legend(labels: Readonly<Record<KeyAction, string>>, t: UiStrings): ReadonlyArray<readonly [string, readonly string[]]>;
  draw(input: DrawInput): void;
}
