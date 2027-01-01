import {
  buildKeyLabels,
  COURT_HEIGHT,
  COURT_WIDTH,
  countsAsComputerWin,
  createBadmintonState,
  createDefaultState,
  getUiStrings,
  keyEventCode,
  resolveKeyCode,
  PHYSICS_STEP,
  setBadmintonPaused,
  startNewMatch,
  stepBadminton,
  toggleBadmintonPaused,
  triggerBadmintonAction,
  updateBadmintonConfig,
  type BadmintonEvent,
  type BadmintonInputState,
  type BadmintonState,
  type CpuLevel,
  type GameMode,
  type KeyAction,
  type KeyLabels,
  type KeyLayoutMap,
  type Language,
  type PersistedState,
  type PlayAsSister,
  type RaceToPoints,
} from '@corner-pup/core';
import {
  drawBadmintonScene,
  fitText,
  getBigSisterPalette,
  getLittleSisterPalette,
  HUD_CLOSE_BTN,
  HUD_PAUSE_BTN,
} from '@corner-pup/art';
import { applyPageLanguage } from '../i18n.js';
import { loadKeyLayout, watchKeyLayout } from '../keyboard-layout.js';
import { BadmintonAudio } from './sound.js';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
const pauseBackdrop = document.getElementById('pause-backdrop') as HTMLDivElement;
const pauseWins = document.getElementById('pause-wins') as HTMLSpanElement;
const playAsLittleBtn = document.getElementById('play-as-little') as HTMLButtonElement;
const playAsBigBtn = document.getElementById('play-as-big') as HTMLButtonElement;
const resumeBtn = document.getElementById('btn-resume') as HTMLButtonElement;
const restartBtn = document.getElementById('btn-restart') as HTMLButtonElement;
const closeBtn = document.getElementById('btn-close') as HTMLButtonElement;
const changeKeysBtn = document.getElementById('btn-keys') as HTMLButtonElement;
const pauseKeys = document.getElementById('pause-keys') as HTMLDivElement;
const cpuField = document.getElementById('field-cpu') as HTMLDivElement;
const playAsLabel = document.getElementById('play-as-label') as HTMLSpanElement;

const modeButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-mode]'));
const cpuButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-cpu]'));
const raceButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-race]'));
const playAsButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-play-as]'));

const audio = new BadmintonAudio();

let appState: PersistedState = createDefaultState(Date.now());
const game: BadmintonState = createBadmintonState(
  {
    mode: appState.gamePrefs.mode,
    cpuLevel: appState.gamePrefs.cpuLevel,
    raceToPoints: appState.gamePrefs.raceToPoints,
    youPlay: appState.gamePrefs.youPlay,
    littleSisterName: appState.settings.littleSisterName,
    bigSisterName: appState.settings.bigSisterName,
  },
  appState.stats.bestRally,
);

// One set of held move keys per player. Player 1 is the pup on the left.
const keys: [BadmintonInputState, BadmintonInputState] = [
  { left: false, right: false },
  { left: false, right: false },
];

function releaseAllKeys(): void {
  for (const input of keys) {
    input.left = false;
    input.right = false;
  }
}

let keyLayout: KeyLayoutMap | null = null;
let keyLabels: KeyLabels = buildKeyLabels(appState.keybindings, 'badminton', game.config.mode);

function refreshKeyLabels(): void {
  keyLabels = buildKeyLabels(appState.keybindings, 'badminton', game.config.mode, keyLayout);
  renderLegend();
}
let hoveredButton: 'pause' | 'close' | null = null;
let focused = true;

let viewScale = 1;
let viewOffsetX = 0;
let viewOffsetY = 0;
let viewDpr = 1;

function nowSec(): number {
  return performance.now() / 1000;
}

function resizeCanvas(): void {
  const vw = Math.max(1, window.innerWidth);
  const vh = Math.max(1, window.innerHeight);
  viewDpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(vw * viewDpr);
  canvas.height = Math.round(vh * viewDpr);

  viewScale = Math.min(vw / COURT_WIDTH, vh / COURT_HEIGHT);
  viewOffsetX = (vw - COURT_WIDTH * viewScale) / 2;
  viewOffsetY = vh - COURT_HEIGHT * viewScale;
}

function toLogical(e: PointerEvent): { x: number; y: number } {
  const r = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - r.left - viewOffsetX) / Math.max(0.0001, viewScale),
    y: (e.clientY - r.top - viewOffsetY) / Math.max(0.0001, viewScale),
  };
}

function hudButtonAt(p: { x: number; y: number }): 'pause' | 'close' | null {
  if (Math.hypot(p.x - HUD_PAUSE_BTN.x, p.y - HUD_PAUSE_BTN.y) <= HUD_PAUSE_BTN.r + 4) {
    return 'pause';
  }
  if (Math.hypot(p.x - HUD_CLOSE_BTN.x, p.y - HUD_CLOSE_BTN.y) <= HUD_CLOSE_BTN.r + 4) {
    return 'close';
  }
  return null;
}

function legendRow(labels: Readonly<Record<KeyAction, string>>, who: string | null): HTMLElement {
  const t = getUiStrings(appState.settings.language).badminton.keys;
  const row = document.createElement('div');
  row.className = 'key-row';
  if (who) {
    const tag = document.createElement('span');
    tag.className = 'key-who';
    tag.textContent = who;
    row.append(tag);
  }
  const items: ReadonlyArray<readonly [string, readonly string[]]> = [
    [t.move, [labels.left, labels.right]],
    [t.jump, [labels.jump]],
    [t.dive, [labels.dive]],
    [t.smash, [labels.smash]],
    [t.drop, [labels.drop]],
    [t.clear, [labels.clear]],
  ];
  for (const [name, caps] of items) {
    const item = document.createElement('span');
    item.className = 'key-item';
    for (const cap of caps) {
      const kbd = document.createElement('kbd');
      kbd.textContent = cap;
      item.append(kbd);
    }
    item.append(name);
    row.append(item);
  }
  return row;
}

/** Shows the keys players have chosen, one row per player. */
function renderLegend(): void {
  const t = getUiStrings(appState.settings.language).badminton;
  const [first, second] = keyLabels.players;
  const rows: HTMLElement[] = [];
  if (first) {
    const twoPlayers = game.config.mode === '2p' && second;
    rows.push(legendRow(first, twoPlayers ? t.hudPlayer1 : null));
    if (twoPlayers) rows.push(legendRow(second, t.hudPlayer2));
  }
  pauseKeys.replaceChildren(...rows);
}

let shownLanguage: Language | null = null;

function syncPauseUi(): void {
  const language = appState.settings.language;
  if (language !== shownLanguage) {
    shownLanguage = language;
    applyPageLanguage(language, 'badminton.windowTitle');
  }
  pauseBackdrop.hidden = !game.paused;
  const strings = getUiStrings(language).badminton;
  pauseWins.textContent = strings.wins(appState.stats.wins);

  const twoPlayers = game.config.mode === '2p';
  cpuField.hidden = twoPlayers;
  playAsLabel.textContent = twoPlayers ? strings.leftPup : strings.youPlay;
  for (const btn of modeButtons) {
    btn.setAttribute('aria-pressed', btn.dataset['mode'] === game.config.mode ? 'true' : 'false');
  }
  refreshKeyLabels();

  playAsLittleBtn.textContent = fitText(appState.settings.littleSisterName || 'Pip', 12);
  playAsBigBtn.textContent = fitText(appState.settings.bigSisterName || 'Taro', 12);

  for (const btn of cpuButtons) {
    btn.setAttribute(
      'aria-pressed',
      btn.dataset['cpu'] === appState.gamePrefs.cpuLevel ? 'true' : 'false',
    );
  }
  for (const btn of raceButtons) {
    btn.setAttribute(
      'aria-pressed',
      Number(btn.dataset['race']) === appState.gamePrefs.raceToPoints ? 'true' : 'false',
    );
  }
  for (const btn of playAsButtons) {
    btn.setAttribute(
      'aria-pressed',
      btn.dataset['playAs'] === appState.gamePrefs.youPlay ? 'true' : 'false',
    );
  }
}

function applyAppState(next: PersistedState): void {
  appState = next;
  audio.setMuted(next.settings.muted);
  game.bestRally = Math.max(game.bestRally, next.stats.bestRally);
  releaseAllKeys();
  updateBadmintonConfig(game, {
    mode: next.gamePrefs.mode,
    cpuLevel: next.gamePrefs.cpuLevel,
    raceToPoints: next.gamePrefs.raceToPoints,
    youPlay: next.gamePrefs.youPlay,
    littleSisterName: next.settings.littleSisterName,
    bigSisterName: next.settings.bigSisterName,
  });
  syncPauseUi();
}

function handleEvents(events: readonly BadmintonEvent[]): void {
  for (const ev of events) {
    if (ev.type === 'serve' || ev.type === 'hit') {
      audio.playHit(ev.kind);
    } else if (ev.type === 'net') {
      audio.playNet();
    } else if (ev.type === 'point') {
      // In 2 players both winners are people, so either gets the happy tone.
      audio.playPoint(game.config.mode === '2p' || ev.winner === 0);
      if (ev.bestRally > appState.stats.bestRally) {
        void window.cornerPup.recordGameResult({ bestRally: ev.bestRally }).then((next) => {
          appState = next;
          syncPauseUi();
        });
      }
    } else if (ev.type === 'match_over') {
      audio.playMatchOver(ev.humanWon);
      void window.cornerPup
        .recordGameResult({ bestRally: ev.bestRally, wonMatch: countsAsComputerWin(ev) })
        .then((next) => {
          appState = next;
          syncPauseUi();
        });
    }
  }
}

function pauseOnFocusLoss(): void {
  releaseAllKeys();
  focused = false;
  if (!game.paused && (game.phase === 'rally' || game.phase === 'serve')) {
    setBadmintonPaused(game, true);
    syncPauseUi();
  }
}

window.addEventListener('keydown', (e) => {
  const code = keyEventCode(e);
  if (!code) return;
  const route = resolveKeyCode(appState.keybindings, 'badminton', game.config.mode, code);
  if (!route) return;
  e.preventDefault();
  const isMove = route.type === 'action' && (route.action === 'left' || route.action === 'right');
  if (e.repeat && !isMove) return;

  if (route.type === 'pause') {
    releaseAllKeys();
    toggleBadmintonPaused(game);
    syncPauseUi();
    if (!game.paused) {
      canvas.focus({ preventScroll: true });
    }
    return;
  }

  if (game.paused) return;
  const { player, action } = route;
  if (action === 'left' || action === 'right') {
    keys[player][action] = true;
    return;
  }
  const events = triggerBadmintonAction(game, action, keys, Math.random, player);
  handleEvents(events);
});

window.addEventListener('keyup', (e) => {
  const code = keyEventCode(e);
  if (!code) return;
  const route = resolveKeyCode(appState.keybindings, 'badminton', game.config.mode, code);
  if (route?.type === 'action' && (route.action === 'left' || route.action === 'right')) {
    keys[route.player][route.action] = false;
  }
});

window.addEventListener('focus', () => {
  focused = true;
});

window.addEventListener('blur', () => {
  pauseOnFocusLoss();
});

canvas.addEventListener('pointermove', (e) => {
  const p = toLogical(e);
  hoveredButton = hudButtonAt(p);
  canvas.style.cursor = hoveredButton ? 'pointer' : 'default';
});

canvas.addEventListener('pointerleave', () => {
  hoveredButton = null;
  canvas.style.cursor = 'default';
});

canvas.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  canvas.focus({ preventScroll: true });
  focused = true;
  const p = toLogical(e);
  const btn = hudButtonAt(p);
  if (btn === 'close') {
    window.cornerPup.closeBadminton();
    return;
  }
  if (btn === 'pause') {
    releaseAllKeys();
    toggleBadmintonPaused(game);
    syncPauseUi();
    return;
  }
  if (game.paused) {
    setBadmintonPaused(game, false);
    syncPauseUi();
  }
});

pauseBackdrop.addEventListener('pointerdown', (e) => {
  if (e.target === pauseBackdrop) {
    setBadmintonPaused(game, false);
    syncPauseUi();
    canvas.focus({ preventScroll: true });
  }
});

resumeBtn.addEventListener('click', () => {
  setBadmintonPaused(game, false);
  syncPauseUi();
  canvas.focus({ preventScroll: true });
});

restartBtn.addEventListener('click', () => {
  releaseAllKeys();
  startNewMatch(game, false);
  syncPauseUi();
  canvas.focus({ preventScroll: true });
});

closeBtn.addEventListener('click', () => {
  window.cornerPup.closeBadminton();
});

changeKeysBtn.addEventListener('click', () => {
  window.cornerPup.openSettings('controls');
});

for (const btn of modeButtons) {
  btn.addEventListener('click', () => {
    const mode = btn.dataset['mode'] as GameMode;
    void window.cornerPup.updateGamePrefs({ mode }).then((next) => {
      applyAppState(next);
      setBadmintonPaused(game, true);
      syncPauseUi();
    });
  });
}

for (const btn of cpuButtons) {
  btn.addEventListener('click', () => {
    const cpuLevel = btn.dataset['cpu'] as CpuLevel;
    void window.cornerPup.updateGamePrefs({ cpuLevel }).then(applyAppState);
  });
}

for (const btn of raceButtons) {
  btn.addEventListener('click', () => {
    const raceToPoints = Number(btn.dataset['race']) as RaceToPoints;
    void window.cornerPup.updateGamePrefs({ raceToPoints }).then((next) => {
      applyAppState(next);
      setBadmintonPaused(game, true);
      syncPauseUi();
    });
  });
}

for (const btn of playAsButtons) {
  btn.addEventListener('click', () => {
    const youPlay = btn.dataset['playAs'] as PlayAsSister;
    void window.cornerPup.updateGamePrefs({ youPlay }).then((next) => {
      applyAppState(next);
      setBadmintonPaused(game, true);
      syncPauseUi();
    });
  });
}

function draw(timeSec: number): void {
  ctx.setTransform(viewDpr, 0, 0, viewDpr, 0, 0);
  ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

  ctx.setTransform(
    viewScale * viewDpr,
    0,
    0,
    viewScale * viewDpr,
    viewOffsetX * viewDpr,
    viewOffsetY * viewDpr,
  );

  const littlePalette = getLittleSisterPalette(
    appState.settings.littleSisterLook,
    appState.settings.littleSisterColors,
  );
  const bigPalette = getBigSisterPalette(appState.settings.bigSisterLook);

  drawBadmintonScene(ctx, {
    state: game,
    littlePalette,
    bigPalette,
    timeSec,
    focused,
    hoveredButton,
    showPauseMessage: false,
    language: appState.settings.language,
    keyLabels,
  });
}

async function init(): Promise<void> {
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);

  const loaded = await window.cornerPup.getState();
  applyAppState(loaded);
  startNewMatch(game, true);
  syncPauseUi();
  canvas.focus({ preventScroll: true });

  keyLayout = await loadKeyLayout();
  refreshKeyLabels();
  watchKeyLayout((layout) => {
    keyLayout = layout;
    refreshKeyLabels();
  });

  window.cornerPup.onStateChanged((next) => {
    const wasPaused = game.paused;
    applyAppState(next);
    if (wasPaused && game.phase === 'serve') {
      setBadmintonPaused(game, true);
      syncPauseUi();
    }
  });

  window.cornerPup.onBadmintonBlur(() => {
    pauseOnFocusLoss();
  });

  let last = nowSec();
  let acc = 0;

  const frame = (): void => {
    const t = nowSec();
    const dt = Math.min(0.05, t - last);
    last = t;

    acc += dt;
    let steps = 0;
    while (acc >= PHYSICS_STEP && steps < 12) {
      const events = stepBadminton(game, PHYSICS_STEP, keys);
      if (events.length > 0) {
        handleEvents(events);
      }
      acc -= PHYSICS_STEP;
      steps++;
    }
    if (steps >= 12) acc = 0;

    draw(t);
    window.requestAnimationFrame(frame);
  };

  window.requestAnimationFrame(frame);
}

void init();
