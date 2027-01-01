import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { app, BrowserWindow, ipcMain, Menu, screen, Tray } from 'electron';
import { autoUpdater } from 'electron-updater';
import {
  applyFeedComplete,
  applyPet,
  drainNeeds,
  getUiStrings,
  isBigSisterLook,
  isCorner,
  isCpuLevel,
  isGameId,
  isGameMode,
  isLanguage,
  isLittleSisterLook,
  isPlayAsSister,
  isRaceToPoints,
  isTalkPace,
  LANGUAGE_IDS,
  LANGUAGE_NAMES,
  languageFromLocale,
  mergeTennisPrefs,
  sanitizeLittleSisterColors,
  sanitizeKeybindings,
  sanitizeName,
  TalkScheduler,
  type Corner,
  type CornerPupSettings,
  type GameId,
  type GamePrefs,
  type KeybindingsState,
  type Language,
  type PersistedState,
  type TalkCategory,
  type TalkPace,
  type TennisPrefs,
} from '@corner-pup/core';
import {
  IPC_CHANNELS,
  type GameResultPayload,
  type PetCommandEvent,
  type PetMotionEvent,
  type SettingsSection,
} from '../shared/ipc.js';
import { MannersMonitor } from './manners.js';
import { getStateFilePath, loadPersistedState, savePersistedState } from './store.js';
import { createFallbackTrayIcon, trayIconFromDataUrl } from './tray-icon.js';
import { startAutoUpdates, type AutoUpdateHandle } from './updater.js';
import {
  clampWindowToWorkArea,
  getBadmintonOverlayBounds,
  getCornerWindowBounds,
  getFloorWindowY,
  getPupLocalX,
  nearestCornerForWindow,
  PET_WINDOW_HEIGHT,
  PET_WINDOW_WIDTH,
} from './window-bounds.js';

const GAME_IDS: readonly GameId[] = ['badminton', 'tennis'];

const IS_SMOKE_TEST = process.env['CORNER_PUP_SMOKE_TEST'] === '1';
const CAPTURE_DIR = process.env['CORNER_PUP_CAPTURE_DIR'] || '';

let petWindow: BrowserWindow | null = null;
let settingsWindow: BrowserWindow | null = null;
let gameWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let isQuitting = false;
let petHiddenForGame = false;
let autoUpdates: AutoUpdateHandle | null = null;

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

function getPetDisplayWorkArea() {
  if (petWindow && !petWindow.isDestroyed()) {
    return screen.getDisplayMatching(petWindow.getBounds()).workArea;
  }
  return getPrimaryWorkArea();
}

function persistNow(): void {
  savePersistedState(app.getPath('userData'), state);
}

function broadcastState(): void {
  for (const win of [petWindow, settingsWindow, gameWindow]) {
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
    language: isLanguage(patch.language) ? patch.language : prev.language,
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

function updateGamePrefs(patch: Partial<GamePrefs>): PersistedState {
  const prev = state.gamePrefs;
  const next: GamePrefs = {
    mode: isGameMode(patch.mode) ? patch.mode : prev.mode,
    cpuLevel: isCpuLevel(patch.cpuLevel) ? patch.cpuLevel : prev.cpuLevel,
    raceToPoints: isRaceToPoints(patch.raceToPoints) ? patch.raceToPoints : prev.raceToPoints,
    youPlay: isPlayAsSister(patch.youPlay) ? patch.youPlay : prev.youPlay,
  };
  state = {
    ...state,
    gamePrefs: next,
  };
  persistNow();
  broadcastState();
  return state;
}

function updateTennisPrefs(patch: Partial<TennisPrefs>): PersistedState {
  state = {
    ...state,
    tennisPrefs: mergeTennisPrefs(state.tennisPrefs, patch),
  };
  persistNow();
  broadcastState();
  return state;
}

/** Picks the game the overlay shows and the Play button opens. */
function setActiveGame(game: unknown): PersistedState {
  if (!isGameId(game) || game === state.activeGame) return state;
  state = { ...state, activeGame: game };
  persistNow();
  broadcastState();
  rebuildTrayMenu();
  return state;
}

function updateKeybindings(raw: KeybindingsState): PersistedState {
  state = {
    ...state,
    keybindings: sanitizeKeybindings(raw),
  };
  persistNow();
  broadcastState();
  return state;
}

function recordGameResult(payload: GameResultPayload): PersistedState {
  const tennis = payload.game === 'tennis';
  const current = tennis ? state.tennisStats : state.stats;
  const nextBest =
    typeof payload.bestRally === 'number' &&
    Number.isFinite(payload.bestRally) &&
    payload.bestRally >= 0
      ? Math.max(current.bestRally, Math.floor(payload.bestRally))
      : current.bestRally;
  const nextWins = current.wins + (payload.wonMatch === true ? 1 : 0);
  if (nextBest !== current.bestRally || nextWins !== current.wins) {
    const next = { bestRally: nextBest, wins: nextWins };
    state = tennis ? { ...state, tennisStats: next } : { ...state, stats: next };
    persistNow();
    broadcastState();
  }
  return state;
}

function restorePetAfterGame(): void {
  const shouldShow = petHiddenForGame;
  petHiddenForGame = false;
  if (!petWindow || petWindow.isDestroyed() || isQuitting) return;
  const workArea = getPetDisplayWorkArea();
  const bounds = getCornerWindowBounds(workArea, state.settings.corner);
  petWindow.setBounds(bounds, false);
  if (shouldShow || !petWindow.isVisible()) {
    petWindow.showInactive();
    petWindow.setAlwaysOnTop(true, 'pop-up-menu');
  }
  sendPetMotion({ mode: 'idle', corner: state.settings.corner });
  rebuildTrayMenu();
}

/**
 * Opens the overlay on a game. With no game named it opens the one played
 * last. If the overlay is already open, it switches to that game.
 */
function openGameWindow(game?: GameId): void {
  if (game) setActiveGame(game);
  if (gameWindow && !gameWindow.isDestroyed()) {
    if (gameWindow.isMinimized()) gameWindow.restore();
    gameWindow.show();
    gameWindow.focus();
    return;
  }

  const workArea = getPetDisplayWorkArea();
  const bounds = getBadmintonOverlayBounds(workArea);

  if (petWindow && !petWindow.isDestroyed() && petWindow.isVisible()) {
    petHiddenForGame = true;
    petWindow.hide();
  }

  const win = new BrowserWindow({
    x: bounds.x,
    y: bounds.y,
    width: bounds.width,
    height: bounds.height,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    focusable: true,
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
  win.setBounds(bounds, false);

  win.once('ready-to-show', () => {
    if (IS_SMOKE_TEST) {
      win.showInactive();
    } else {
      win.show();
      win.focus();
    }
    rebuildTrayMenu();
  });

  win.on('blur', () => {
    if (!win.isDestroyed()) {
      win.webContents.send(IPC_CHANNELS.GAME_BLUR);
    }
  });

  win.on('closed', () => {
    gameWindow = null;
    raiseSettingsOverGame();
    restorePetAfterGame();
  });

  if (process.env['ELECTRON_RENDERER_URL']) {
    void win.loadURL(`${process.env['ELECTRON_RENDERER_URL']}/game/index.html`);
  } else {
    void win.loadFile(join(__dirname, '../renderer/game/index.html'));
  }

  gameWindow = win;
  rebuildTrayMenu();
}

function closeGameWindow(): void {
  if (gameWindow && !gameWindow.isDestroyed()) {
    gameWindow.close();
  }
}

// The game overlay floats above everything, so a settings window opened from it
// has to float above the overlay or it would open hidden behind it.
function raiseSettingsOverGame(): void {
  if (!settingsWindow || settingsWindow.isDestroyed()) return;
  const gameOpen = Boolean(gameWindow && !gameWindow.isDestroyed());
  settingsWindow.setAlwaysOnTop(gameOpen, 'screen-saver');
}

function openSettingsWindow(section?: SettingsSection): void {
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    if (settingsWindow.isMinimized()) settingsWindow.restore();
    raiseSettingsOverGame();
    settingsWindow.show();
    settingsWindow.focus();
    if (section) settingsWindow.webContents.send(IPC_CHANNELS.SETTINGS_SECTION, section);
    return;
  }

  settingsWindow = new BrowserWindow({
    width: 720,
    height: 650,
    useContentSize: true,
    resizable: false,
    maximizable: false,
    minimizable: true,
    autoHideMenuBar: true,
    title: getUiStrings(state.settings.language).settings.windowTitle,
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
  raiseSettingsOverGame();

  const hash = section ?? '';
  if (process.env['ELECTRON_RENDERER_URL']) {
    void settingsWindow.loadURL(
      `${process.env['ELECTRON_RENDERER_URL']}/settings/index.html${hash ? `#${hash}` : ''}`,
    );
  } else {
    void settingsWindow.loadFile(join(__dirname, '../renderer/settings/index.html'), { hash });
  }
}

function rebuildTrayMenu(): void {
  if (!tray) return;
  const visible = Boolean(petWindow && !petWindow.isDestroyed() && petWindow.isVisible());
  const petName = state.settings.littleSisterName;
  const strings = getUiStrings(state.settings.language);
  const t = strings.tray;

  const setTalkPace = (pace: TalkPace) => {
    updateSettings({ talkPace: pace });
  };
  const talkPaceItem = (pace: TalkPace): Electron.MenuItemConstructorOptions => ({
    label: strings.talkPaces[pace],
    type: 'radio',
    checked: state.settings.talkPace === pace,
    click: () => setTalkPace(pace),
  });
  const languageItem = (language: Language): Electron.MenuItemConstructorOptions => ({
    label: LANGUAGE_NAMES[language],
    type: 'radio',
    checked: state.settings.language === language,
    click: () => {
      updateSettings({ language });
    },
  });

  const gameOpen = Boolean(gameWindow && !gameWindow.isDestroyed());
  const menu = Menu.buildFromTemplate([
    {
      label: visible ? t.hide(petName) : t.show(petName),
      click: () => togglePetVisibility(),
    },
    {
      label: t.feed,
      click: () => {
        if (petWindow && !petWindow.isDestroyed() && !petWindow.isVisible()) {
          petWindow.showInactive();
          rebuildTrayMenu();
        }
        sendPetCommand({ type: 'feed' });
      },
    },
    {
      label: t.play,
      submenu: [
        ...GAME_IDS.map(
          (id): Electron.MenuItemConstructorOptions => ({
            label: id === 'badminton' ? t.playBadminton : t.playTennis,
            type: 'radio',
            checked: gameOpen && state.activeGame === id,
            click: () => openGameWindow(id),
          }),
        ),
        ...(gameOpen
          ? [
              { type: 'separator' } as const,
              { label: t.closeGame, click: () => closeGameWindow() },
            ]
          : []),
      ],
    },
    {
      label: t.talks,
      submenu: [talkPaceItem('quiet'), talkPaceItem('sometimes'), talkPaceItem('chatty')],
    },
    {
      label: t.language,
      submenu: LANGUAGE_IDS.map(languageItem),
    },
    {
      label: t.settings,
      click: () => openSettingsWindow(),
    },
    { type: 'separator' },
    {
      label: t.startWithWindows,
      type: 'checkbox',
      checked: state.settings.startWithWindows,
      click: (item) => {
        updateSettings({ startWithWindows: item.checked });
      },
    },
    {
      label: t.mute,
      type: 'checkbox',
      checked: state.settings.muted,
      click: (item) => {
        updateSettings({ muted: item.checked });
      },
    },
    { type: 'separator' },
    {
      label: t.quit,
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

  ipcMain.handle(IPC_CHANNELS.GAME_PREFS_UPDATE, (_event, patch: Partial<GamePrefs>) => {
    return updateGamePrefs(patch);
  });

  ipcMain.handle(IPC_CHANNELS.TENNIS_PREFS_UPDATE, (_event, patch: Partial<TennisPrefs>) => {
    return updateTennisPrefs(patch);
  });

  ipcMain.handle(IPC_CHANNELS.ACTIVE_GAME_SET, (_event, game: unknown) => {
    return setActiveGame(game);
  });

  ipcMain.handle(IPC_CHANNELS.KEYBINDINGS_UPDATE, (_event, next: KeybindingsState) => {
    return updateKeybindings(next);
  });

  ipcMain.handle(IPC_CHANNELS.GAME_RECORD_RESULT, (_event, payload: GameResultPayload) => {
    return recordGameResult(payload);
  });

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

  ipcMain.on(IPC_CHANNELS.PET_OPEN_SETTINGS, (_event, section?: SettingsSection) => {
    openSettingsWindow(section === 'controls' ? section : undefined);
  });

  ipcMain.on(IPC_CHANNELS.GAME_OPEN, (_event, game?: unknown) => {
    openGameWindow(isGameId(game) ? game : undefined);
  });

  ipcMain.on(IPC_CHANNELS.GAME_CLOSE, () => {
    closeGameWindow();
  });

  ipcMain.handle(IPC_CHANNELS.PET_REQUEST_LINE, (_event, category: TalkCategory) => {
    return talkScheduler.pickLine(category, state.settings.language);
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
  const result = talkScheduler.pollScheduledTalk(
    state.settings.talkPace,
    state.needs,
    manners,
    state.settings.language,
  );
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
      await settingsWindow.webContents.executeJavaScript(
        "document.getElementById('controls')?.scrollIntoView({ block: 'start' })",
      );
      await new Promise((r) => setTimeout(r, 250));
      const controlsImage = await settingsWindow.webContents.capturePage();
      writeFileSync(join(CAPTURE_DIR, 'settings-controls.png'), controlsImage.toPNG());
    }
  }

  // Verify opening the overlay on the saved game, switching games in the same
  // window, and closing it.
  openGameWindow();
  let gameSummary: Record<string, unknown> | null = null;
  if (gameWindow) {
    await new Promise<void>((resolve) => {
      if (!gameWindow || !gameWindow.webContents.isLoading()) {
        resolve();
        return;
      }
      gameWindow.webContents.once('did-finish-load', () => resolve());
    });
    await new Promise((r) => setTimeout(r, 450));

    const shownGame = (): Promise<unknown> =>
      gameWindow!.webContents.executeJavaScript('document.documentElement.dataset.game');
    const firstGame = await shownGame();

    gameSummary = {
      firstGame,
      bounds: gameWindow.getBounds(),
      alwaysOnTop: gameWindow.isAlwaysOnTop(),
      focusable: gameWindow.isFocusable(),
      visible: gameWindow.isVisible(),
      petHiddenWhilePlaying: !win.isVisible(),
    };

    if (CAPTURE_DIR) {
      const gameImage = await gameWindow.webContents.capturePage();
      writeFileSync(join(CAPTURE_DIR, `${String(firstGame)}-window.png`), gameImage.toPNG());

      // Serve and let the ball fly, so the capture shows a rally.
      for (const type of ['keyDown', 'keyUp'] as const) {
        gameWindow.webContents.sendInputEvent({ type, keyCode: 'V' });
      }
      await new Promise((r) => setTimeout(r, 650));
      const rallyImage = await gameWindow.webContents.capturePage();
      writeFileSync(join(CAPTURE_DIR, `${String(firstGame)}-rally.png`), rallyImage.toPNG());

      gameWindow.webContents.send(IPC_CHANNELS.GAME_BLUR);
      await new Promise((r) => setTimeout(r, 200));
      const pausedImage = await gameWindow.webContents.capturePage();
      writeFileSync(join(CAPTURE_DIR, `${String(firstGame)}-paused.png`), pausedImage.toPNG());
    }

    // The other game opens in the same window, as it does from the pause card
    // and the tray menu.
    const other: GameId = firstGame === 'tennis' ? 'badminton' : 'tennis';
    const windowsBefore = BrowserWindow.getAllWindows().length;
    openGameWindow(other);
    await new Promise((r) => setTimeout(r, 450));
    gameSummary['switchedGame'] = await shownGame();
    gameSummary['activeGameAfterSwitch'] = state.activeGame;
    gameSummary['sameWindowAfterSwitch'] = BrowserWindow.getAllWindows().length === windowsBefore;
    if (CAPTURE_DIR) {
      const otherImage = await gameWindow.webContents.capturePage();
      writeFileSync(join(CAPTURE_DIR, `${other}-window.png`), otherImage.toPNG());
    }

    const closedPromise = new Promise<void>((resolve) => {
      if (!gameWindow || gameWindow.isDestroyed()) {
        resolve();
        return;
      }
      gameWindow.once('closed', () => resolve());
    });
    closeGameWindow();
    await closedPromise;
    await new Promise((r) => setTimeout(r, 150));
    gameSummary['petRestoredAfterClose'] = win.isVisible();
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
    gamePrefs: state.gamePrefs,
    keybindings: state.keybindings,
    activeGame: state.activeGame,
    tennisPrefs: state.tennisPrefs,
    game: gameSummary,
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
    state = loadPersistedState(
      app.getPath('userData'),
      Date.now(),
      languageFromLocale(app.getPreferredSystemLanguages()[0] ?? app.getLocale()),
    );
    persistNow();
    talkScheduler.setPace(state.settings.talkPace, Date.now());
    applyStartWithWindows(state.settings.startWithWindows);
    mannersMonitor.start();

    registerIpc();
    petWindow = createPetWindow();
    createTray();
    startBackgroundTimers();
    autoUpdates = startAutoUpdates({
      updater: autoUpdater,
      enabled: app.isPackaged && !IS_SMOKE_TEST,
    });

    screen.on('display-metrics-changed', () => {
      if (petWindow && !petWindow.isDestroyed() && motionMode === 'idle') {
        petWindow.setBounds(
          getCornerWindowBounds(getPetDisplayWorkArea(), state.settings.corner),
          false,
        );
      }
      if (gameWindow && !gameWindow.isDestroyed()) {
        gameWindow.setBounds(getBadmintonOverlayBounds(getPetDisplayWorkArea()), false);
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
    autoUpdates?.stop();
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
