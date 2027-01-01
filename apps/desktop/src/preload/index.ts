import { contextBridge, ipcRenderer } from 'electron';
import type {
  CornerPupSettings,
  GamePrefs,
  OwnPicturesBySister,
  PersistedState,
  PicturePose,
  PictureSister,
  TalkCategory,
} from '@corner-pup/core';
import {
  IPC_CHANNELS,
  type CornerPupBridge,
  type GameResultPayload,
  type PetCommandEvent,
  type PetMotionEvent,
  type PickOwnPictureResult,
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
  recordGameResult: (payload: GameResultPayload) =>
    ipcRenderer.invoke(IPC_CHANNELS.GAME_RECORD_RESULT, payload) as Promise<PersistedState>,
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
  openSettings: () => {
    ipcRenderer.send(IPC_CHANNELS.PET_OPEN_SETTINGS);
  },
  openBadminton: () => {
    ipcRenderer.send(IPC_CHANNELS.BADMINTON_OPEN);
  },
  closeBadminton: () => {
    ipcRenderer.send(IPC_CHANNELS.BADMINTON_CLOSE);
  },
  onBadmintonBlur: (listener) => {
    const handler = () => {
      listener();
    };
    ipcRenderer.on(IPC_CHANNELS.BADMINTON_BLUR, handler);
    return () => {
      ipcRenderer.off(IPC_CHANNELS.BADMINTON_BLUR, handler);
    };
  },
  requestLine: (category: TalkCategory) =>
    ipcRenderer.invoke(IPC_CHANNELS.PET_REQUEST_LINE, category) as Promise<string>,
  getOwnPictures: () =>
    ipcRenderer.invoke(IPC_CHANNELS.OWN_PICTURES_GET) as Promise<OwnPicturesBySister>,
  onOwnPicturesChanged: (listener) => {
    const handler = (_event: Electron.IpcRendererEvent, next: OwnPicturesBySister) => {
      listener(next);
    };
    ipcRenderer.on(IPC_CHANNELS.OWN_PICTURES_CHANGED, handler);
    return () => {
      ipcRenderer.off(IPC_CHANNELS.OWN_PICTURES_CHANGED, handler);
    };
  },
  pickOwnPicture: (sister: PictureSister, pose: PicturePose) =>
    ipcRenderer.invoke(IPC_CHANNELS.OWN_PICTURES_PICK, sister, pose) as Promise<PickOwnPictureResult>,
  removeOwnPicture: (sister: PictureSister, pose: PicturePose) =>
    ipcRenderer.invoke(IPC_CHANNELS.OWN_PICTURES_REMOVE, sister, pose) as Promise<OwnPicturesBySister>,
  clearSisterOwnPictures: (sister: PictureSister) =>
    ipcRenderer.invoke(IPC_CHANNELS.OWN_PICTURES_CLEAR_SISTER, sister) as Promise<OwnPicturesBySister>,
};

contextBridge.exposeInMainWorld('cornerPup', api);
