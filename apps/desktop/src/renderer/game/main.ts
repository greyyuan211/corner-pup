import {
  COURT_HEIGHT,
  COURT_WIDTH,
  createBadmintonState,
  createDefaultState,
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
  type GameAction,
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
import { BadmintonAudio } from './sound.js';
import { OwnPictureCache } from '../own-picture-cache.js';

const ownPictures = new OwnPictureCache();

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
const pauseBackdrop = document.getElementById('pause-backdrop') as HTMLDivElement;
const pauseWins = document.getElementById('pause-wins') as HTMLSpanElement;
const playAsLittleBtn = document.getElementById('play-as-little') as HTMLButtonElement;
const playAsBigBtn = document.getElementById('play-as-big') as HTMLButtonElement;
const resumeBtn = document.getElementById('btn-resume') as HTMLButtonElement;
const restartBtn = document.getElementById('btn-restart') as HTMLButtonElement;
const closeBtn = document.getElementById('btn-close') as HTMLButtonElement;

const cpuButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-cpu]'));
const raceButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-race]'));
const playAsButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-play-as]'));

const audio = new BadmintonAudio();

let appState: PersistedState = createDefaultState(Date.now());
const game: BadmintonState = createBadmintonState(
  {
    cpuLevel: appState.gamePrefs.cpuLevel,
    raceToPoints: appState.gamePrefs.raceToPoints,
    youPlay: appState.gamePrefs.youPlay,
    littleSisterName: appState.settings.littleSisterName,
    bigSisterName: appState.settings.bigSisterName,
  },
  appState.stats.bestRally,
);

const keys: BadmintonInputState = { left: false, right: false };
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

function syncPauseUi(): void {
  pauseBackdrop.hidden = !game.paused;
  const wins = appState.stats.wins;
  pauseWins.textContent = `${wins} ${wins === 1 ? 'win' : 'wins'}`;

  playAsLittleBtn.textContent = fitText(appState.settings.littleSisterName || 'Pip', 12);
  playAsBigBtn.textContent = fitText(appState.settings.bigSisterName || 'Pepper', 12);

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
  updateBadmintonConfig(game, {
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
      audio.playPoint(ev.winner === 0);
      if (ev.bestRally > appState.stats.bestRally) {
        void window.cornerPup.recordGameResult({ bestRally: ev.bestRally }).then((next) => {
          appState = next;
          syncPauseUi();
        });
      }
    } else if (ev.type === 'match_over') {
      audio.playMatchOver(ev.humanWon);
      void window.cornerPup
        .recordGameResult({ bestRally: ev.bestRally, wonMatch: ev.humanWon })
        .then((next) => {
          appState = next;
          syncPauseUi();
        });
    }
  }
}

type KeyIntent = 'left' | 'right' | 'pause' | GameAction;

const KEY_CODE_MAP: Record<string, KeyIntent> = {
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  KeyW: 'jump',
  ArrowUp: 'jump',
  KeyS: 'dive',
  ArrowDown: 'dive',
  KeyJ: 'smash',
  KeyK: 'drop',
  KeyL: 'clear',
  KeyP: 'pause',
  Escape: 'pause',
};

const KEY_CHAR_MAP: Record<string, KeyIntent> = {
  a: 'left',
  d: 'right',
  w: 'jump',
  s: 'dive',
  j: 'smash',
  k: 'drop',
  l: 'clear',
  p: 'pause',
};

function resolveKeyIntent(e: KeyboardEvent): KeyIntent | null {
  return KEY_CODE_MAP[e.code] ?? KEY_CHAR_MAP[e.key.toLowerCase()] ?? null;
}

function pauseOnFocusLoss(): void {
  keys.left = false;
  keys.right = false;
  focused = false;
  if (!game.paused && (game.phase === 'rally' || game.phase === 'serve')) {
    setBadmintonPaused(game, true);
    syncPauseUi();
  }
}

window.addEventListener('keydown', (e) => {
  const intent = resolveKeyIntent(e);
  if (!intent) return;
  e.preventDefault();
  if (e.repeat && intent !== 'left' && intent !== 'right') return;

  if (intent === 'pause') {
    keys.left = false;
    keys.right = false;
    toggleBadmintonPaused(game);
    syncPauseUi();
    if (!game.paused) {
      canvas.focus({ preventScroll: true });
    }
    return;
  }

  if (intent === 'left' || intent === 'right') {
    if (game.paused) return;
    keys[intent] = true;
    return;
  }

  if (game.paused) return;
  const events = triggerBadmintonAction(game, intent, keys);
  handleEvents(events);
});

window.addEventListener('keyup', (e) => {
  const intent = resolveKeyIntent(e);
  if (intent === 'left' || intent === 'right') {
    keys[intent] = false;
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
    keys.left = false;
    keys.right = false;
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
  keys.left = false;
  keys.right = false;
  startNewMatch(game, false);
  syncPauseUi();
  canvas.focus({ preventScroll: true });
});

closeBtn.addEventListener('click', () => {
  window.cornerPup.closeBadminton();
});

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

  const littlePlayer = game.players.find((p) => p.role === 'little');
  const bigPlayer = game.players.find((p) => p.role === 'big');
  const littlePose = littlePlayer && littlePlayer.happyT > 0 ? 'happy' : 'play';
  const bigPose = bigPlayer && bigPlayer.happyT > 0 ? 'happy' : 'play';

  drawBadmintonScene(ctx, {
    state: game,
    littlePalette,
    bigPalette,
    timeSec,
    focused,
    hoveredButton,
    showPauseMessage: false,
    pictures: {
      littleSister: ownPictures.getImage('little_sister', littlePose),
      bigSister: ownPictures.getImage('big_sister', bigPose),
    },
  });
}

async function init(): Promise<void> {
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);

  const loaded = await window.cornerPup.getState();
  applyAppState(loaded);
  ownPictures.setPictures(await window.cornerPup.getOwnPictures());
  window.cornerPup.onOwnPicturesChanged((next) => {
    ownPictures.setPictures(next);
  });
  startNewMatch(game, true);
  syncPauseUi();
  canvas.focus({ preventScroll: true });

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
