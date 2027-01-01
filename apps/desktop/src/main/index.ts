import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { app, BrowserWindow, ipcMain, Menu, screen, Tray } from 'electron';
import {
  applyFeedComplete,
  applyPet,
  drainNeeds,
  isBigSisterLook,
  isCorner,
  isLittleSisterLook,
  isTalkPace,
  sanitizeLittleSisterColors,
  sanitizeName,
  TalkScheduler,
  type Corner,
  type CornerPupSettings,
  type PersistedState,
  type TalkCategory,
  type TalkPace,
} from '@corner-pup/core';
import { IPC_CHANNELS, type PetCommandEvent, type PetMotionEvent } from '../shared/ipc.js';
import { MannersMonitor } from './manners.js';
import { getStateFilePath, loadPersistedState, savePersistedState } from './store.js';
import { createFallbackTrayIcon, trayIconFromDataUrl } from './tray-icon.js';
import {
  clampWindowToWorkArea,
  getCornerWindowBounds,
  getFloorWindowY,
  getPupLocalX,
  nearestCornerForWindow,
  PET_WINDOW_HEIGHT,
  PET_WINDOW_WIDTH,
} from './window-bounds.js';

const IS_SMOKE_TEST = process.env['CORNER_PUP_SMOKE_TEST'] === '1';
const CAPTURE_DIR = process.env['CORNER_PUP_CAPTURE_DIR'] || '';

let petWindow: BrowserWindow | null = null;
let settingsWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let isQuitting = false;

let state: PersistedState;
const talkScheduler = new TalkScheduler({
  now: () => Date.now(),
  random: () => Math.random(),
});
const mannersMonitor = new MannersMonitor();

let dragOffset: { x: number; y: number } | null = null;
let motionTimer: ReturnType<typeof setInterval> | null = null;
let needsTimer: ReturnType<typeof setInterval> | null = null;
let talkTimer: ReturnType<typeof setInterval> | null = null;
let fallVy = 0;
let walkTargetX: number | null = null;
let motionMode: 'idle' | 'drag' | 'fall' | 'walk' = 'idle';

function getPrimaryWorkArea() {
  return screen.getPrimaryDisplay().workArea;
}

function persistNow(): void {
  savePersistedState(app.getPath('userData'), state);
}

function broadcastState(): void {
  for (const win of [petWindow, settingsWindow]) {
    if (win && !win.isDestroyed()) {
      win.webContents.send(IPC_CHANNELS.STATE_CHANGED, state);
    }
  }
}

function sendPetMotion(event: PetMotionEvent): void {
  if (petWindow && !petWindow.isDestroyed()) {
    petWindow.webContents.send(IPC_CHANNELS.PET_MOTION, event);
  }
}

function sendPetCommand(command: PetCommandEvent): void {
  if (petWindow && !petWindow.isDestroyed()) {
    petWindow.webContents.send(IPC_CHANNELS.PET_COMMAND, command);
  }
}

function applyStartWithWindows(enabled: boolean): void {
  if (!app.isPackaged || IS_SMOKE_TEST) return;
  try {
    app.setLoginItemSettings({
      openAtLogin: enabled,
    });
  } catch {
    // Ignore login-item errors in restricted environments.
  }
}

function stopMotionTimer(): void {
  if (motionTimer) {
    clearInterval(motionTimer);
    motionTimer = null;
  }
}

function startWalkToCorner(targetCorner: Corner): void {
  if (!petWindow || petWindow.isDestroyed()) return;
  const workArea = getPrimaryWorkArea();
  const targetBounds = getCornerWindowBounds(workArea, targetCorner);
  const current = petWindow.getBounds();

  if (Math.abs(current.x - targetBounds.x) <= 2 && Math.abs(current.y - targetBounds.y) <= 2) {
    petWindow.setBounds(targetBounds, false);
    motionMode = 'idle';
    walkTargetX = null;
    stopMotionTimer();
    sendPetMotion({ mode: 'idle', corner: targetCorner });
    return;
  }

  motionMode = 'walk';
  walkTargetX = targetBounds.x;
  const walkFace: 1 | -1 = targetBounds.x >= current.x ? 1 : -1;
  sendPetMotion({ mode: 'walk', face: walkFace, corner: targetCorner });

  stopMotionTimer();
  let lastTs = Date.now();
  motionTimer = setInterval(() => {
    if (!petWindow || petWindow.isDestroyed() || walkTargetX === null) {
      stopMotionTimer();
      return;
    }
    const now = Date.now();
    const dt = Math.min(0.05, (now - lastTs) / 1000);
    lastTs = now;

    const bounds = petWindow.getBounds();
    const floorY = getFloorWindowY(getPrimaryWorkArea());
    const dx = walkTargetX - bounds.x;
    const step = 175 * dt;
    if (Math.abs(dx) <= step) {
      petWindow.setBounds(
        { x: Math.round(walkTargetX), y: floorY, width: PET_WINDOW_WIDTH, height: PET_WINDOW_HEIGHT },
        false,
      );
      motionMode = 'idle';
      walkTargetX = null;
      stopMotionTimer();
      sendPetMotion({ mode: 'idle', corner: state.settings.corner });
      return;
    }
    const nextX = Math.round(bounds.x + Math.sign(dx) * step);
    petWindow.setBounds(
      { x: nextX, y: floorY, width: PET_WINDOW_WIDTH, height: PET_WINDOW_HEIGHT },
      false,
    );
  }, 16);
}

function startFallAfterDrag(): void {
  if (!petWindow || petWindow.isDestroyed()) return;
  motionMode = 'fall';
  fallVy = 0;
  sendPetMotion({ mode: 'fall', corner: state.settings.corner });

  stopMotionTimer();
  let lastTs = Date.now();
  motionTimer = setInterval(() => {
    if (!petWindow || petWindow.isDestroyed()) {
      stopMotionTimer();
      return;
    }
    const now = Date.now();
    const dt = Math.min(0.05, (now - lastTs) / 1000);
    lastTs = now;

    const workArea = getPrimaryWorkArea();
    const floorY = getFloorWindowY(workArea);
    const bounds = petWindow.getBounds();

    fallVy += 1900 * dt;
    const nextY = bounds.y + fallVy * dt;
    if (nextY >= floorY) {
      petWindow.setBounds(
        { x: bounds.x, y: floorY, width: PET_WINDOW_WIDTH, height: PET_WINDOW_HEIGHT },
        false,
      );
      stopMotionTimer();

      const nearest = nearestCornerForWindow(
        bounds.x,
        getPupLocalX(state.settings.corner),
        workArea,
      );
      if (nearest !== state.settings.corner) {
        state = {
          ...state,
          settings: {
            ...state.settings,
            corner: nearest,
          },
        };
        persistNow();
        broadcastState();
      }
      sendPetMotion({ mode: 'idle', corner: state.settings.corner, landed: true });
      startWalkToCorner(state.settings.corner);
      return;
    }
    petWindow.setBounds(
      { x: bounds.x, y: Math.round(nextY), width: PET_WINDOW_WIDTH, height: PET_WINDOW_HEIGHT },
      false,
    );
  }, 16);
}

function updateSettings(patch: Partial<CornerPupSettings>): PersistedState {
  const prev = state.settings;
  const nextLook = isLittleSisterLook(patch.littleSisterLook)
    ? patch.littleSisterLook
    : prev.littleSisterLook;
  const lookChanged = nextLook !== prev.littleSisterLook;

  const nextColors =
    patch.littleSisterColors !== undefined
      ? sanitizeLittleSisterColors(nextLook, patch.littleSisterColors)
      : lookChanged
        ? {}
        : prev.littleSisterColors;

  const next: CornerPupSettings = {
    littleSisterName:
      patch.littleSisterName !== undefined
        ? sanitizeName(patch.littleSisterName, prev.littleSisterName)
        : prev.littleSisterName,
    littleSisterLook: nextLook,
    littleSisterColors: nextColors,
    bigSisterName:
      patch.bigSisterName !== undefined
        ? sanitizeName(patch.bigSisterName, prev.bigSisterName)
        : prev.bigSisterName,
    bigSisterLook: isBigSisterLook(patch.bigSisterLook)
      ? patch.bigSisterLook
      : prev.bigSisterLook,
    corner: isCorner(patch.corner) ? patch.corner : prev.corner,
    talkPace: isTalkPace(patch.talkPace) ? patch.talkPace : prev.talkPace,
    muted: typeof patch.muted === 'boolean' ? patch.muted : prev.muted,
    startWithWindows:
      typeof patch.startWithWindows === 'boolean'
        ? patch.startWithWindows
        : prev.startWithWindows,
  };

  state = {
    ...state,
    needs: drainNeeds(state.needs, Date.now()),
    settings: next,
  };
  persistNow();
  broadcastState();
  rebuildTrayMenu();

  if (next.startWithWindows !== prev.startWithWindows) {
    applyStartWithWindows(next.startWithWindows);
  }
  if (next.talkPace !== prev.talkPace) {
    talkScheduler.setPace(next.talkPace, Date.now());
  }
  if (next.corner !== prev.corner && motionMode !== 'drag' && motionMode !== 'fall') {
    startWalkToCorner(next.corner);
  }
  return state;
}

function togglePetVisibility(): void {
  if (!petWindow || petWindow.isDestroyed()) return;
  if (petWindow.isVisible()) {
    petWindow.hide();
  } else {
    petWindow.showInactive();
    petWindow.setAlwaysOnTop(true, 'pop-up-menu');
  }
  rebuildTrayMenu();
}

function openSettingsWindow(): void {
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    if (settingsWindow.isMinimized()) settingsWindow.restore();
    settingsWindow.show();
    settingsWindow.focus();
    return;
  }

  settingsWindow = new BrowserWindow({
    width: 720,
    height: 555,
    useContentSize: true,
    resizable: false,
    maximizable: false,
    minimizable: true,
    autoHideMenuBar: true,
    title: 'Corner Pup settings',
    backgroundColor: '#FFF8EC',
    show: !IS_SMOKE_TEST,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  settingsWindow.on('closed', () => {
    settingsWindow = null;
  });

  if (process.env['ELECTRON_RENDERER_URL']) {
    void settingsWindow.loadURL(`${process.env['ELECTRON_RENDERER_URL']}/settings/index.html`);
  } else {
    void settingsWindow.loadFile(join(__dirname, '../renderer/settings/index.html'));
  }
}

function rebuildTrayMenu(): void {
  if (!tray) return;
  const visible = Boolean(petWindow && !petWindow.isDestroyed() && petWindow.isVisible());
  const petName = state.settings.littleSisterName;

  const setTalkPace = (pace: TalkPace) => {
    updateSettings({ talkPace: pace });
  };

  const menu = Menu.buildFromTemplate([
    {
      label: visible ? `Hide ${petName}` : `Show ${petName}`,
      click: () => togglePetVisibility(),
    },
    {
      label: 'Feed',
      click: () => {
        if (petWindow && !petWindow.isDestroyed() && !petWindow.isVisible()) {
          petWindow.showInactive();
          rebuildTrayMenu();
        }
        sendPetCommand({ type: 'feed' });
      },
    },
    {
      label: 'Play badminton',
      enabled: false,
    },
    {
      label: 'Talks',
      submenu: [
        {
          label: 'Quiet',
          type: 'radio',
          checked: state.settings.talkPace === 'quiet',
          click: () => setTalkPace('quiet'),
        },
        {
          label: 'Sometimes',
          type: 'radio',
          checked: state.settings.talkPace === 'sometimes',
          click: () => setTalkPace('sometimes'),
        },
        {
          label: 'Chatty',
          type: 'radio',
          checked: state.settings.talkPace === 'chatty',
          click: () => setTalkPace('chatty'),
        },
      ],
    },
    {
      label: 'Settings',
      click: () => openSettingsWindow(),
    },
    { type: 'separator' },
    {
      label: 'Start with Windows',
      type: 'checkbox',
      checked: state.settings.startWithWindows,
      click: (item) => {
        updateSettings({ startWithWindows: item.checked });
      },
    },
    {
      label: 'Mute',
      type: 'checkbox',
      checked: state.settings.muted,
      click: (item) => {
        updateSettings({ muted: item.checked });
      },
    },
    { type: 'separator' },
    {
      label: 'Quit',
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);

  tray.setToolTip(`Corner Pup - ${petName}`);
  tray.setContextMenu(menu);
}

function createTray(): void {
  tray = new Tray(createFallbackTrayIcon());
  tray.on('click', () => {
    togglePetVisibility();
  });
  rebuildTrayMenu();
}

function createPetWindow(): BrowserWindow {
  const workArea = getPrimaryWorkArea();
  const bounds = getCornerWindowBounds(workArea, state.settings.corner);

  const win = new BrowserWindow({
    x: bounds.x,
    y: bounds.y,
    width: bounds.width,
    height: bounds.height,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    focusable: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    thickFrame: false,
    hasShadow: false,
    backgroundColor: '#00000000',
    show: false,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  win.setAlwaysOnTop(true, 'pop-up-menu');
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: false });
  win.setIgnoreMouseEvents(true, { forward: true });
  win.setBounds(bounds, false);

  win.once('ready-to-show', () => {
    win.showInactive();
    rebuildTrayMenu();
  });

  win.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault();
      win.hide();
      rebuildTrayMenu();
    }
  });

  if (process.env['ELECTRON_RENDERER_URL']) {
    void win.loadURL(`${process.env['ELECTRON_RENDERER_URL']}/pet/index.html`);
  } else {
    void win.loadFile(join(__dirname, '../renderer/pet/index.html'));
  }

  return win;
}

function registerIpc(): void {
  ipcMain.handle(IPC_CHANNELS.STATE_GET, () => {
    state = {
      ...state,
      needs: drainNeeds(state.needs, Date.now()),
    };
    return state;
  });

  ipcMain.handle(
    IPC_CHANNELS.SETTINGS_UPDATE,
    (_event, patch: Partial<CornerPupSettings>) => {
      return updateSettings(patch);
    },
  );

  ipcMain.handle(IPC_CHANNELS.NEEDS_PET, (_event, amount: number) => {
    state = {
      ...state,
      needs: applyPet(state.needs, amount, Date.now()),
    };
    persistNow();
    broadcastState();
    return state;
  });

  ipcMain.handle(IPC_CHANNELS.NEEDS_FEED_COMPLETE, () => {
    state = {
      ...state,
      needs: applyFeedComplete(state.needs, Date.now()),
    };
    persistNow();
    broadcastState();
    return state;
  });

  ipcMain.on(IPC_CHANNELS.PET_SET_IGNORE_MOUSE, (_event, ignore: boolean) => {
    if (!petWindow || petWindow.isDestroyed()) return;
    if (ignore && motionMode !== 'drag') {
      petWindow.setIgnoreMouseEvents(true, { forward: true });
    } else {
      petWindow.setIgnoreMouseEvents(false);
    }
  });

  ipcMain.on(
    IPC_CHANNELS.PET_DRAG_START,
    (_event, payload: { offsetX: number; offsetY: number }) => {
      if (!petWindow || petWindow.isDestroyed()) return;
      stopMotionTimer();
      motionMode = 'drag';
      dragOffset = { x: payload.offsetX, y: payload.offsetY };
      petWindow.setIgnoreMouseEvents(false);
      sendPetMotion({ mode: 'drag', corner: state.settings.corner });
    },
  );

  ipcMain.on(IPC_CHANNELS.PET_DRAG_MOVE, () => {
    if (!petWindow || petWindow.isDestroyed() || !dragOffset || motionMode !== 'drag') return;
    const cursor = screen.getCursorScreenPoint();
    const clamped = clampWindowToWorkArea(
      cursor.x - dragOffset.x,
      cursor.y - dragOffset.y,
      getPrimaryWorkArea(),
    );
    petWindow.setBounds(
      { x: clamped.x, y: clamped.y, width: PET_WINDOW_WIDTH, height: PET_WINDOW_HEIGHT },
      false,
    );
  });

  ipcMain.on(IPC_CHANNELS.PET_DRAG_END, () => {
    if (motionMode !== 'drag') return;
    dragOffset = null;
    startFallAfterDrag();
  });

  ipcMain.on(IPC_CHANNELS.PET_TRAY_ICON, (_event, dataUrl: string) => {
    if (!tray) return;
    const img = trayIconFromDataUrl(dataUrl);
    if (img) {
      tray.setImage(img);
    }
  });

  ipcMain.on(IPC_CHANNELS.PET_OPEN_SETTINGS, () => {
    openSettingsWindow();
  });

  ipcMain.handle(IPC_CHANNELS.PET_REQUEST_LINE, (_event, category: TalkCategory) => {
    return talkScheduler.pickLine(category);
  });
}

function startBackgroundTimers(): void {
  needsTimer = setInterval(() => {
    state = {
      ...state,
      needs: drainNeeds(state.needs, Date.now()),
    };
    persistNow();
    broadcastState();
  }, 60_000);

  talkTimer = setInterval(() => {
    void checkScheduledTalk();
  }, 15_000);
}

async function checkScheduledTalk(): Promise<void> {
  const nextAt = talkScheduler.getNextTalkAt();
  if (state.settings.talkPace === 'quiet' || nextAt === null || Date.now() < nextAt) {
    return;
  }
  state = {
    ...state,
    needs: drainNeeds(state.needs, Date.now()),
  };
  const manners = await mannersMonitor.getState();
  const result = talkScheduler.pollScheduledTalk(state.settings.talkPace, state.needs, manners);
  if (result) {
    sendPetCommand({ type: 'talk', text: result.text });
  }
}

async function runSmokeVerification(win: BrowserWindow): Promise<void> {
  await new Promise<void>((resolve) => {
    if (win.webContents.isLoading()) {
      win.webContents.once('did-finish-load', () => resolve());
    } else {
      resolve();
    }
  });
  await new Promise((r) => setTimeout(r, 450));

  const workArea = getPrimaryWorkArea();
  const bounds = win.getBounds();
  const contentBounds = win.getContentBounds();

  if (CAPTURE_DIR) {
    mkdirSync(CAPTURE_DIR, { recursive: true });
    const petImage = await win.webContents.capturePage();
    writeFileSync(join(CAPTURE_DIR, 'pet-window.png'), petImage.toPNG());

    openSettingsWindow();
    if (settingsWindow) {
      await new Promise<void>((resolve) => {
        if (!settingsWindow || !settingsWindow.webContents.isLoading()) {
          resolve();
          return;
        }
        settingsWindow.webContents.once('did-finish-load', () => resolve());
      });
      settingsWindow.showInactive();
      await new Promise((r) => setTimeout(r, 350));
      const settingsImage = await settingsWindow.webContents.capturePage();
      writeFileSync(join(CAPTURE_DIR, 'settings-window.png'), settingsImage.toPNG());
    }
  }

  const summary = {
    ready: true,
    bounds,
    contentBounds,
    workArea,
    alwaysOnTop: win.isAlwaysOnTop(),
    focusable: win.isFocusable(),
    visible: win.isVisible(),
    trayCreated: tray !== null,
    stateFileExists: existsSync(getStateFilePath(app.getPath('userData'))),
    settings: state.settings,
  };
  writeFileSync(
    join(app.getPath('userData'), 'smoke-result.json'),
    JSON.stringify(summary, null, 2),
    'utf8',
  );
  isQuitting = true;
  app.quit();
}

const gotLock = IS_SMOKE_TEST ? true : app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (petWindow && !petWindow.isDestroyed()) {
      petWindow.showInactive();
      petWindow.setAlwaysOnTop(true, 'pop-up-menu');
      rebuildTrayMenu();
    }
  });

  app.whenReady().then(() => {
    state = loadPersistedState(app.getPath('userData'), Date.now());
    persistNow();
    talkScheduler.setPace(state.settings.talkPace, Date.now());
    applyStartWithWindows(state.settings.startWithWindows);
    mannersMonitor.start();

    registerIpc();
    petWindow = createPetWindow();
    createTray();
    startBackgroundTimers();

    screen.on('display-metrics-changed', () => {
      if (petWindow && !petWindow.isDestroyed() && motionMode === 'idle') {
        petWindow.setBounds(
          getCornerWindowBounds(getPrimaryWorkArea(), state.settings.corner),
          false,
        );
      }
    });

    if (IS_SMOKE_TEST) {
      void runSmokeVerification(petWindow);
    }
  });

  app.on('window-all-closed', () => {
    // Keep running in the system tray until Quit is selected.
  });

  app.on('before-quit', () => {
    isQuitting = true;
    stopMotionTimer();
    if (needsTimer) clearInterval(needsTimer);
    if (talkTimer) clearInterval(talkTimer);
    mannersMonitor.stop();
    if (state) {
      state = {
        ...state,
        needs: drainNeeds(state.needs, Date.now()),
      };
      persistNow();
    }
  });
}
