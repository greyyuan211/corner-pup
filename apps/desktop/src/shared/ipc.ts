import type {
  Corner,
  CornerPupSettings,
  PersistedState,
  TalkCategory,
} from '@corner-pup/core';

export const IPC_CHANNELS = {
  STATE_GET: 'corner-pup:state-get',
  STATE_CHANGED: 'corner-pup:state-changed',
  SETTINGS_UPDATE: 'corner-pup:settings-update',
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

export interface CornerPupBridge {
  getState: () => Promise<PersistedState>;
  onStateChanged: (listener: (state: PersistedState) => void) => () => void;
  updateSettings: (patch: Partial<CornerPupSettings>) => Promise<PersistedState>;
  pet: (amount: number) => Promise<PersistedState>;
  feedComplete: () => Promise<PersistedState>;
  setIgnoreMouse: (ignore: boolean) => void;
  dragStart: (offsetX: number, offsetY: number) => void;
  dragMove: () => void;
  dragEnd: () => void;
  onPetMotion: (listener: (event: PetMotionEvent) => void) => () => void;
  onPetCommand: (listener: (event: PetCommandEvent) => void) => () => void;
  updateTrayIcon: (dataUrl: string) => void;
  openSettings: () => void;
  requestLine: (category: TalkCategory) => Promise<string>;
}
