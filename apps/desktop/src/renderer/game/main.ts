import {
  buildKeyLabels,
  COURT_HEIGHT,
  COURT_WIDTH,
  createDefaultState,
  getUiStrings,
  keyEventCode,
  resolveKeyCode,
  PHYSICS_STEP,
  type CpuLevel,
  type GameId,
  type GameMode,
  type KeyAction,
  type KeyLabels,
  type KeyLayoutMap,
  type Language,
  type PersistedState,
  type PlayAsSister,
  type RaceToGames,
  type RaceToPoints,
  type TennisScoring,
  type TennisSurface,
} from '@corner-pup/core';
import {
  fitText,
  getBigSisterPalette,
  getLittleSisterPalette,
  HUD_CLOSE_BTN,
  HUD_PAUSE_BTN,
} from '@corner-pup/art';
import { applyPageLanguage } from '../i18n.js';
import { loadKeyLayout, watchKeyLayout } from '../keyboard-layout.js';
import { createBadmintonRuntime } from './badminton-runtime.js';
import type { GameRuntime, HeldKeys } from './runtime.js';
import { GameAudio } from './sound.js';
import { createTennisRuntime } from './tennis-runtime.js';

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
const pauseTip = document.getElementById('pause-tip') as HTMLParagraphElement;
const cpuField = document.getElementById('field-cpu') as HTMLDivElement;
const scoringField = document.getElementById('field-scoring') as HTMLDivElement;
const gamesField = document.getElementById('field-games') as HTMLDivElement;
const raceField = document.getElementById('field-race') as HTMLDivElement;
const surfaceField = document.getElementById('field-surface') as HTMLDivElement;
const playAsLabel = document.getElementById('play-as-label') as HTMLSpanElement;

const gameButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-game]'));
const modeButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-mode]'));
const cpuButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-cpu]'));
const raceButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-race]'));
const scoringButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-scoring]'));
const gamesButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-games]'));
const surfaceButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-surface]'));
const playAsButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-play-as]'));

const audio = new GameAudio();

let appState: PersistedState = createDefaultState(Date.now());

function recordResult(payload: Parameters<typeof window.cornerPup.recordGameResult>[0]): void {
  void window.cornerPup.recordGameResult(payload).then((next) => {
    appState = next;
    syncPauseUi();
  });
}

const env = { app: () => appState, audio, record: recordResult };
const runtimes: Record<GameId, GameRuntime> = {
  badminton: createBadmintonRuntime(env),
  tennis: createTennisRuntime(env),
};
let game: GameRuntime = runtimes[appState.activeGame];

// One set of held move keys per player. Player 1 is the pup on the left.
const keys: HeldKeys = [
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
let keyLabels: KeyLabels = buildKeyLabels(appState.keybindings, game.id, game.mode());

function refreshKeyLabels(): void {
  keyLabels = buildKeyLabels(appState.keybindings, game.id, game.mode(), keyLayout);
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
  const t = getUiStrings(appState.settings.language);
  const row = document.createElement('div');
  row.className = 'key-row';
  if (who) {
    const tag = document.createElement('span');
    tag.className = 'key-who';
    tag.textContent = who;
    row.append(tag);
  }
  for (const [name, caps] of game.legend(labels, t)) {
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
    const twoPlayers = game.mode() === '2p' && second;
    rows.push(legendRow(first, twoPlayers ? t.hudPlayer1 : null));
    if (twoPlayers) rows.push(legendRow(second, t.hudPlayer2));
  }
  pauseKeys.replaceChildren(...rows);
}

let shownLanguage: Language | null = null;
let shownGame: GameId | null = null;

function setPressed(buttons: readonly HTMLButtonElement[], isOn: (btn: HTMLButtonElement) => boolean): void {
  for (const btn of buttons) btn.setAttribute('aria-pressed', isOn(btn) ? 'true' : 'false');
}

function syncPauseUi(): void {
  const language = appState.settings.language;
  if (language !== shownLanguage || game.id !== shownGame) {
    shownLanguage = language;
    shownGame = game.id;
    document.documentElement.dataset['game'] = game.id;
    const strings = applyPageLanguage(language, game.titlePath);
    const label = game.id === 'tennis' ? strings.tennis.courtLabel : strings.badminton.courtLabel;
    canvas.setAttribute('aria-label', label);
    const surfaces = strings.tennis.surfaces;
    for (const btn of surfaceButtons) {
      btn.textContent = surfaces[btn.dataset['surface'] as TennisSurface];
    }
  }
  pauseBackdrop.hidden = !game.paused();
  const strings = getUiStrings(language);
  const badminton = strings.badminton;
  const prefs = game.prefs(appState);
  const tennis = game.id === 'tennis';
  pauseWins.textContent = badminton.wins(game.wins(appState));

  const twoPlayers = game.mode() === '2p';
  const pointsRace = !tennis || prefs.scoring === 'points';
  cpuField.hidden = twoPlayers;
  scoringField.hidden = !tennis;
  gamesField.hidden = !tennis || pointsRace;
  raceField.hidden = !pointsRace;
  surfaceField.hidden = !tennis;
  pauseTip.hidden = !tennis;
  pauseTip.textContent = tennis ? strings.tennis.tip : '';
  playAsLabel.textContent = twoPlayers ? badminton.leftPup : badminton.youPlay;
  refreshKeyLabels();

  playAsLittleBtn.textContent = fitText(appState.settings.littleSisterName || 'Pip', 12);
  playAsBigBtn.textContent = fitText(appState.settings.bigSisterName || 'Taro', 12);

  setPressed(gameButtons, (b) => b.dataset['game'] === game.id);
  setPressed(modeButtons, (b) => b.dataset['mode'] === prefs.mode);
  setPressed(cpuButtons, (b) => b.dataset['cpu'] === prefs.cpuLevel);
  setPressed(raceButtons, (b) => Number(b.dataset['race']) === prefs.raceToPoints);
  setPressed(scoringButtons, (b) => b.dataset['scoring'] === prefs.scoring);
  setPressed(gamesButtons, (b) => Number(b.dataset['games']) === prefs.raceToGames);
  setPressed(surfaceButtons, (b) => b.dataset['surface'] === prefs.surface);
  setPressed(playAsButtons, (b) => b.dataset['playAs'] === prefs.youPlay);
}

function applyAppState(next: PersistedState): void {
  appState = next;
  audio.setMuted(next.settings.muted);
  releaseAllKeys();
  runtimes.badminton.sync(next);
  runtimes.tennis.sync(next);
  if (next.activeGame !== game.id) {
    // Another window picked the other game: start it fresh behind the card.
    game = runtimes[next.activeGame];
    game.newMatch(true);
    game.setPaused(true);
  }
  syncPauseUi();
}

function pauseOnFocusLoss(): void {
  releaseAllKeys();
  focused = false;
  const phase = game.phase();
  if (!game.paused() && (phase === 'rally' || phase === 'serve')) {
    game.setPaused(true);
    syncPauseUi();
  }
}

window.addEventListener('keydown', (e) => {
  const code = keyEventCode(e);
  if (!code) return;
  const route = resolveKeyCode(appState.keybindings, game.id, game.mode(), code);
  if (!route) return;
  e.preventDefault();
  const isMove = route.type === 'action' && (route.action === 'left' || route.action === 'right');
  if (e.repeat && !isMove) return;

  if (route.type === 'pause') {
    releaseAllKeys();
    game.togglePaused();
    syncPauseUi();
    if (!game.paused()) {
      canvas.focus({ preventScroll: true });
    }
    return;
  }

  if (game.paused()) return;
  const { player, action } = route;
  if (action === 'left' || action === 'right') {
    keys[player][action] = true;
    return;
  }
  game.act(player, action, keys);
});

window.addEventListener('keyup', (e) => {
  const code = keyEventCode(e);
  if (!code) return;
  const route = resolveKeyCode(appState.keybindings, game.id, game.mode(), code);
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
    window.cornerPup.closeGame();
    return;
  }
  if (btn === 'pause') {
    releaseAllKeys();
    game.togglePaused();
    syncPauseUi();
    return;
  }
  if (game.paused()) {
    game.setPaused(false);
    syncPauseUi();
  }
});

pauseBackdrop.addEventListener('pointerdown', (e) => {
  if (e.target === pauseBackdrop) {
    game.setPaused(false);
    syncPauseUi();
    canvas.focus({ preventScroll: true });
  }
});

resumeBtn.addEventListener('click', () => {
  game.setPaused(false);
  syncPauseUi();
  canvas.focus({ preventScroll: true });
});

restartBtn.addEventListener('click', () => {
  releaseAllKeys();
  game.newMatch(false);
  syncPauseUi();
  canvas.focus({ preventScroll: true });
});

closeBtn.addEventListener('click', () => {
  window.cornerPup.closeGame();
});

changeKeysBtn.addEventListener('click', () => {
  window.cornerPup.openSettings('controls');
});

/** Saves a change, then starts the match over behind the card when the rules moved. */
function restartAfter(request: Promise<PersistedState>): void {
  void request.then((next) => {
    applyAppState(next);
    game.setPaused(true);
    syncPauseUi();
  });
}

function updatePrefs(patch: {
  mode?: GameMode;
  cpuLevel?: CpuLevel;
  raceToPoints?: RaceToPoints;
  youPlay?: PlayAsSister;
  scoring?: TennisScoring;
  raceToGames?: RaceToGames;
  surface?: TennisSurface;
}): Promise<PersistedState> {
  if (game.id === 'tennis') return window.cornerPup.updateTennisPrefs(patch);
  const { scoring: _scoring, raceToGames: _games, surface: _surface, ...shared } = patch;
  return window.cornerPup.updateGamePrefs(shared);
}

for (const btn of gameButtons) {
  btn.addEventListener('click', () => {
    const next = btn.dataset['game'] as GameId;
    if (next === game.id) return;
    // applyAppState notices the new game and starts it fresh behind the card.
    void window.cornerPup.setActiveGame(next).then(applyAppState);
  });
}

for (const btn of modeButtons) {
  btn.addEventListener('click', () => {
    restartAfter(updatePrefs({ mode: btn.dataset['mode'] as GameMode }));
  });
}

for (const btn of cpuButtons) {
  btn.addEventListener('click', () => {
    void updatePrefs({ cpuLevel: btn.dataset['cpu'] as CpuLevel }).then(applyAppState);
  });
}

for (const btn of raceButtons) {
  btn.addEventListener('click', () => {
    restartAfter(updatePrefs({ raceToPoints: Number(btn.dataset['race']) as RaceToPoints }));
  });
}

for (const btn of scoringButtons) {
  btn.addEventListener('click', () => {
    restartAfter(updatePrefs({ scoring: btn.dataset['scoring'] as TennisScoring }));
  });
}

for (const btn of gamesButtons) {
  btn.addEventListener('click', () => {
    restartAfter(updatePrefs({ raceToGames: Number(btn.dataset['games']) as RaceToGames }));
  });
}

for (const btn of surfaceButtons) {
  btn.addEventListener('click', () => {
    void updatePrefs({ surface: btn.dataset['surface'] as TennisSurface }).then(applyAppState);
  });
}

for (const btn of playAsButtons) {
  btn.addEventListener('click', () => {
    restartAfter(updatePrefs({ youPlay: btn.dataset['playAs'] as PlayAsSister }));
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

  game.draw({
    ctx,
    timeSec,
    focused,
    hoveredButton,
    keyLabels,
    language: appState.settings.language,
    littlePalette: getLittleSisterPalette(
      appState.settings.littleSisterLook,
      appState.settings.littleSisterColors,
    ),
    bigPalette: getBigSisterPalette(appState.settings.bigSisterLook),
  });
}

async function init(): Promise<void> {
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);

  const loaded = await window.cornerPup.getState();
  appState = loaded;
  game = runtimes[loaded.activeGame];
  applyAppState(loaded);
  game.newMatch(true);
  syncPauseUi();
  canvas.focus({ preventScroll: true });

  keyLayout = await loadKeyLayout();
  refreshKeyLabels();
  watchKeyLayout((layout) => {
    keyLayout = layout;
    refreshKeyLabels();
  });

  window.cornerPup.onStateChanged((next) => {
    const wasPaused = game.paused();
    applyAppState(next);
    if (wasPaused && game.phase() === 'serve') {
      game.setPaused(true);
      syncPauseUi();
    }
  });

  window.cornerPup.onGameBlur(() => {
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
      game.step(PHYSICS_STEP, keys);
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
