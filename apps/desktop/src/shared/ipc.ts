import type {
  Corner,
  CornerPupSettings,
  GameId,
  GamePrefs,
  KeybindingsState,
  PersistedState,
  TalkCategory,
  TennisPrefs,
} from '@corner-pup/core';

export const IPC_CHANNELS = {
  STATE_GET: 'corner-pup:state-get',
  STATE_CHANGED: 'corner-pup:state-changed',
  SETTINGS_UPDATE: 'corner-pup:settings-update',
  GAME_PREFS_UPDATE: 'corner-pup:game-prefs-update',
  TENNIS_PREFS_UPDATE: 'corner-pup:tennis-prefs-update',
  ACTIVE_GAME_SET: 'corner-pup:active-game-set',
  GAME_RECORD_RESULT: 'corner-pup:game-record-result',
  KEYBINDINGS_UPDATE: 'corner-pup:keybindings-update',
  SETTINGS_SECTION: 'corner-pup:settings-section',
  NEEDS_PET: 'corner-pup:needs-pet',
  NEEDS_FEED_COMPLETE: 'corner-pup:needs-feed-complete',
  PET_SET_IGNORE_MOUSE: 'corner-pup:pet-set-ignore-mouse',
  PET_DRAG_START: 'corner-pup:pet-drag-start',
  PET_DRAG_MOVE: 'corner-pup:pet-drag-move',
  PET_DRAG_END: 'corner-pup:pet-drag-end',
  PET_MOTION: 'corner-pup:pet-motion',
  PET_COMMAND: 'corner-pup:pet-command',
  PET_TRAY_ICON: 'corner-pup:pet-tray-icon',
  PET_OPEN_SETTINGS: 'corner-pup:pet-open-settings',
  PET_REQUEST_LINE: 'corner-pup:pet-request-line',
  GAME_OPEN: 'corner-pup:game-open',
  GAME_CLOSE: 'corner-pup:game-close',
  GAME_BLUR: 'corner-pup:game-blur',
} as const;

export type PetMotionMode = 'idle' | 'drag' | 'fall' | 'walk';

export interface PetMotionEvent {
  mode: PetMotionMode;
  face?: 1 | -1;
  corner: Corner;
  landed?: boolean;
}

export type PetCommandEvent =
  | { type: 'feed' }
  | { type: 'talk'; text: string }
  | { type: 'wake' };

/** A part of the settings window the game can open straight to. */
export type SettingsSection = 'controls';

export interface GameResultPayload {
  game: GameId;
  bestRally: number;
  wonMatch?: boolean;
}

export interface CornerPupBridge {
  getState: () => Promise<PersistedState>;
  onStateChanged: (listener: (state: PersistedState) => void) => () => void;
  updateSettings: (patch: Partial<CornerPupSettings>) => Promise<PersistedState>;
  updateGamePrefs: (patch: Partial<GamePrefs>) => Promise<PersistedState>;
  updateTennisPrefs: (patch: Partial<TennisPrefs>) => Promise<PersistedState>;
  /** Picks the game the overlay shows and Pip's Play button opens. */
  setActiveGame: (game: GameId) => Promise<PersistedState>;
  recordGameResult: (payload: GameResultPayload) => Promise<PersistedState>;
  updateKeybindings: (next: KeybindingsState) => Promise<PersistedState>;
  onSettingsSection: (listener: (section: SettingsSection) => void) => () => void;
  pet: (amount: number) => Promise<PersistedState>;
  feedComplete: () => Promise<PersistedState>;
  setIgnoreMouse: (ignore: boolean) => void;
  dragStart: (offsetX: number, offsetY: number) => void;
  dragMove: () => void;
  dragEnd: () => void;
  onPetMotion: (listener: (event: PetMotionEvent) => void) => () => void;
  onPetCommand: (listener: (event: PetCommandEvent) => void) => () => void;
  updateTrayIcon: (dataUrl: string) => void;
  openSettings: (section?: SettingsSection) => void;
  /** Opens the overlay on a game, or on the last one played when none is named. */
  openGame: (game?: GameId) => void;
  closeGame: () => void;
  onGameBlur: (listener: () => void) => () => void;
  requestLine: (category: TalkCategory) => Promise<string>;
}
