import { contextBridge, ipcRenderer } from 'electron';
import type {
  CornerPupSettings,
  GameId,
  GamePrefs,
  KeybindingsState,
  PersistedState,
  TalkCategory,
  TennisPrefs,
} from '@corner-pup/core';
import {
  IPC_CHANNELS,
  type CornerPupBridge,
  type GameResultPayload,
  type PetCommandEvent,
  type PetMotionEvent,
  type SettingsSection,
} from '../shared/ipc.js';

const api: CornerPupBridge = {
  getState: () => ipcRenderer.invoke(IPC_CHANNELS.STATE_GET) as Promise<PersistedState>,
  onStateChanged: (listener) => {
    const handler = (_event: Electron.IpcRendererEvent, next: PersistedState) => {
      listener(next);
    };
    ipcRenderer.on(IPC_CHANNELS.STATE_CHANGED, handler);
    return () => {
      ipcRenderer.off(IPC_CHANNELS.STATE_CHANGED, handler);
    };
  },
  updateSettings: (patch: Partial<CornerPupSettings>) =>
    ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_UPDATE, patch) as Promise<PersistedState>,
  updateGamePrefs: (patch: Partial<GamePrefs>) =>
    ipcRenderer.invoke(IPC_CHANNELS.GAME_PREFS_UPDATE, patch) as Promise<PersistedState>,
  updateTennisPrefs: (patch: Partial<TennisPrefs>) =>
    ipcRenderer.invoke(IPC_CHANNELS.TENNIS_PREFS_UPDATE, patch) as Promise<PersistedState>,
  setActiveGame: (game: GameId) =>
    ipcRenderer.invoke(IPC_CHANNELS.ACTIVE_GAME_SET, game) as Promise<PersistedState>,
  recordGameResult: (payload: GameResultPayload) =>
    ipcRenderer.invoke(IPC_CHANNELS.GAME_RECORD_RESULT, payload) as Promise<PersistedState>,
  updateKeybindings: (next: KeybindingsState) =>
    ipcRenderer.invoke(IPC_CHANNELS.KEYBINDINGS_UPDATE, next) as Promise<PersistedState>,
  onSettingsSection: (listener) => {
    const handler = (_event: Electron.IpcRendererEvent, section: SettingsSection) => {
      listener(section);
    };
    ipcRenderer.on(IPC_CHANNELS.SETTINGS_SECTION, handler);
    return () => {
      ipcRenderer.off(IPC_CHANNELS.SETTINGS_SECTION, handler);
    };
  },
  pet: (amount: number) =>
    ipcRenderer.invoke(IPC_CHANNELS.NEEDS_PET, amount) as Promise<PersistedState>,
  feedComplete: () =>
    ipcRenderer.invoke(IPC_CHANNELS.NEEDS_FEED_COMPLETE) as Promise<PersistedState>,
  setIgnoreMouse: (ignore: boolean) => {
    ipcRenderer.send(IPC_CHANNELS.PET_SET_IGNORE_MOUSE, ignore);
  },
  dragStart: (offsetX: number, offsetY: number) => {
    ipcRenderer.send(IPC_CHANNELS.PET_DRAG_START, { offsetX, offsetY });
  },
  dragMove: () => {
    ipcRenderer.send(IPC_CHANNELS.PET_DRAG_MOVE);
  },
  dragEnd: () => {
    ipcRenderer.send(IPC_CHANNELS.PET_DRAG_END);
  },
  onPetMotion: (listener) => {
    const handler = (_event: Electron.IpcRendererEvent, ev: PetMotionEvent) => {
      listener(ev);
    };
    ipcRenderer.on(IPC_CHANNELS.PET_MOTION, handler);
    return () => {
      ipcRenderer.off(IPC_CHANNELS.PET_MOTION, handler);
    };
  },
  onPetCommand: (listener) => {
    const handler = (_event: Electron.IpcRendererEvent, cmd: PetCommandEvent) => {
      listener(cmd);
    };
    ipcRenderer.on(IPC_CHANNELS.PET_COMMAND, handler);
    return () => {
      ipcRenderer.off(IPC_CHANNELS.PET_COMMAND, handler);
    };
  },
  updateTrayIcon: (dataUrl: string) => {
    ipcRenderer.send(IPC_CHANNELS.PET_TRAY_ICON, dataUrl);
  },
  openSettings: (section?: SettingsSection) => {
    ipcRenderer.send(IPC_CHANNELS.PET_OPEN_SETTINGS, section);
  },
  openGame: (game?: GameId) => {
    ipcRenderer.send(IPC_CHANNELS.GAME_OPEN, game);
  },
  closeGame: () => {
    ipcRenderer.send(IPC_CHANNELS.GAME_CLOSE);
  },
  onGameBlur: (listener) => {
    const handler = () => {
      listener();
    };
    ipcRenderer.on(IPC_CHANNELS.GAME_BLUR, handler);
    return () => {
      ipcRenderer.off(IPC_CHANNELS.GAME_BLUR, handler);
    };
  },
  requestLine: (category: TalkCategory) =>
    ipcRenderer.invoke(IPC_CHANNELS.PET_REQUEST_LINE, category) as Promise<string>,
};

contextBridge.exposeInMainWorld('cornerPup', api);
