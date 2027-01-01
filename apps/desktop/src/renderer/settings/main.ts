import {
  bindKey,
  BIG_SISTER_PRESET_NAMES,
  buildKeyLabels,
  createDefaultState,
  getUiStrings,
  keyEventCode,
  keyGroupsFor,
  keyLabel,
  resetKeyGroup,
  LITTLE_SISTER_DESIGNS,
  LITTLE_SISTER_LOOK_IDS,
  LITTLE_SISTER_PRESET_NAMES,
  resolveLittleSisterColors,
  type BigSisterLook,
  type Corner,
  type CpuLevel,
  type GameId,
  type GameMode,
  type RaceToGames,
  type TennisScoring,
  type TennisSurface,
  type KeyAction,
  type KeyGroupId,
  type KeyLayoutMap,
  type Language,
  type LittleSisterLook,
  type PersistedState,
  type PlayAsSister,
  type RaceToPoints,
  type TalkPace,
} from '@corner-pup/core';
import { drawBigSisterTile, drawDesignTile, fitText } from '@corner-pup/art';
import { applyPageLanguage } from '../i18n.js';
import { loadKeyLayout, watchKeyLayout } from '../keyboard-layout.js';

let state: PersistedState = createDefaultState(Date.now());

const designButtons = Array.from(
  document.querySelectorAll<HTMLButtonElement>('[data-design]'),
);
const designCanvases = Array.from(
  document.querySelectorAll<HTMLCanvasElement>('[data-dcanvas]'),
);
const petNameButtons = Array.from(
  document.querySelectorAll<HTMLButtonElement>('[data-pet-name]'),
);
const sisNameButtons = Array.from(
  document.querySelectorAll<HTMLButtonElement>('[data-sis-name]'),
);
const sisLookButtons = Array.from(
  document.querySelectorAll<HTMLButtonElement>('[data-sis-look]'),
);
const cornerButtons = Array.from(
  document.querySelectorAll<HTMLButtonElement>('[data-corner]'),
);
const talkButtons = Array.from(
  document.querySelectorAll<HTMLButtonElement>('[data-talk]'),
);
const mutedButtons = Array.from(
  document.querySelectorAll<HTMLButtonElement>('[data-muted]'),
);
const languageButtons = Array.from(
  document.querySelectorAll<HTMLButtonElement>('[data-language]'),
);
const cpuButtons = Array.from(
  document.querySelectorAll<HTMLButtonElement>('[data-cpu]'),
);
const raceButtons = Array.from(
  document.querySelectorAll<HTMLButtonElement>('[data-race]'),
);
const playAsButtons = Array.from(
  document.querySelectorAll<HTMLButtonElement>('[data-play-as]'),
);
const modeButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-mode]'));
const tmodeButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-tmode]'));
const tcpuButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-tcpu]'));
const traceButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-trace]'));
const tscoringButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-tscoring]'));
const tgamesButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-tgames]'));
const tsurfaceButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-tsurface]'));
const tplayAsButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-tplay-as]'));
const controlsGameButtons = Array.from(
  document.querySelectorAll<HTMLButtonElement>('[data-controls-game]'),
);
const settingsTcpuField = document.getElementById('settings-tfield-cpu') as HTMLDivElement;
const settingsTgamesField = document.getElementById('settings-tfield-games') as HTMLDivElement;
const settingsTraceField = document.getElementById('settings-tfield-race') as HTMLDivElement;
const settingsTplayAsLabel = document.getElementById('settings-tplay-as-label') as HTMLSpanElement;
const settingsTplayLittle = document.getElementById('settings-tplay-little') as HTMLButtonElement;
const settingsTplayBig = document.getElementById('settings-tplay-big') as HTMLButtonElement;
const controlsModeButtons = Array.from(
  document.querySelectorAll<HTMLButtonElement>('[data-controls-mode]'),
);
const settingsCpuField = document.getElementById('settings-field-cpu') as HTMLDivElement;
const settingsPlayAsLabel = document.getElementById('settings-play-as-label') as HTMLSpanElement;
const controlsSection = document.getElementById('controls') as HTMLElement;
const controlsGroups = document.getElementById('controls-groups') as HTMLDivElement;
const controlsNote = document.getElementById('controls-note') as HTMLParagraphElement;
const settingsPlayLittle = document.getElementById('settings-play-little') as HTMLButtonElement;
const settingsPlayBig = document.getElementById('settings-play-big') as HTMLButtonElement;

const petNameOwn = document.getElementById('pet-name-own') as HTMLInputElement;
const sisNameOwn = document.getElementById('sis-name-own') as HTMLInputElement;
const colorFur = document.getElementById('color-fur') as HTMLInputElement;
const colorEars = document.getElementById('color-ears') as HTMLInputElement;
const colorBow = document.getElementById('color-bow') as HTMLInputElement;
const resetColorsBtn = document.getElementById('reset-colors') as HTMLButtonElement;
const bigPreviewCanvas = document.getElementById('big-preview') as HTMLCanvasElement;

function drawTileCanvas(cv: HTMLCanvasElement): void {
  const id = cv.dataset['dcanvas'] as LittleSisterLook;
  const dpr = window.devicePixelRatio || 1;
  const tw = 150;
  const th = 124;
  cv.width = Math.round(tw * dpr);
  cv.height = Math.round(th * dpr);
  const c = cv.getContext('2d');
  if (!c) return;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const overrides =
    id === state.settings.littleSisterLook ? state.settings.littleSisterColors : undefined;
  drawDesignTile(c, id, overrides);
}

function drawBigPreview(): void {
  const dpr = window.devicePixelRatio || 1;
  const tw = 120;
  const th = 110;
  bigPreviewCanvas.width = Math.round(tw * dpr);
  bigPreviewCanvas.height = Math.round(th * dpr);
  const c = bigPreviewCanvas.getContext('2d');
  if (!c) return;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawBigSisterTile(c, state.settings.bigSisterLook);
}

let shownLanguage: Language | null = null;

function syncUI(): void {
  const s = state.settings;

  if (s.language !== shownLanguage) {
    shownLanguage = s.language;
    applyPageLanguage(s.language, 'settings.windowTitle');
  }

  for (const btn of designButtons) {
    const active = btn.dataset['design'] === s.littleSisterLook;
    btn.setAttribute('aria-checked', active ? 'true' : 'false');
    btn.tabIndex = active ? 0 : -1;
  }

  for (const cv of designCanvases) {
    drawTileCanvas(cv);
  }
  drawBigPreview();

  for (const btn of petNameButtons) {
    btn.setAttribute('aria-pressed', btn.dataset['petName'] === s.littleSisterName ? 'true' : 'false');
  }
  if (document.activeElement !== petNameOwn) {
    const isPreset = (LITTLE_SISTER_PRESET_NAMES as readonly string[]).includes(s.littleSisterName);
    petNameOwn.value = isPreset ? '' : s.littleSisterName;
  }

  const resolved = resolveLittleSisterColors(s.littleSisterLook, s.littleSisterColors);
  if (document.activeElement !== colorFur) colorFur.value = resolved.fur.toLowerCase();
  if (document.activeElement !== colorEars) colorEars.value = resolved.ears.toLowerCase();
  if (document.activeElement !== colorBow) colorBow.value = resolved.bowTie.toLowerCase();
  resetColorsBtn.disabled = !(
    s.littleSisterColors.fur ||
    s.littleSisterColors.ears ||
    s.littleSisterColors.bowTie
  );

  for (const btn of sisNameButtons) {
    btn.setAttribute('aria-pressed', btn.dataset['sisName'] === s.bigSisterName ? 'true' : 'false');
  }
  if (document.activeElement !== sisNameOwn) {
    const isPreset = (BIG_SISTER_PRESET_NAMES as readonly string[]).includes(s.bigSisterName);
    sisNameOwn.value = isPreset ? '' : s.bigSisterName;
  }

  for (const btn of sisLookButtons) {
    btn.setAttribute('aria-pressed', btn.dataset['sisLook'] === s.bigSisterLook ? 'true' : 'false');
  }

  for (const btn of cornerButtons) {
    btn.setAttribute('aria-pressed', btn.dataset['corner'] === s.corner ? 'true' : 'false');
  }

  for (const btn of talkButtons) {
    btn.setAttribute('aria-pressed', btn.dataset['talk'] === s.talkPace ? 'true' : 'false');
  }

  for (const btn of mutedButtons) {
    btn.setAttribute('aria-pressed', String(s.muted) === btn.dataset['muted'] ? 'true' : 'false');
  }

  for (const btn of languageButtons) {
    btn.setAttribute('aria-pressed', btn.dataset['language'] === s.language ? 'true' : 'false');
  }

  for (const btn of cpuButtons) {
    btn.setAttribute(
      'aria-pressed',
      btn.dataset['cpu'] === state.gamePrefs.cpuLevel ? 'true' : 'false',
    );
  }

  for (const btn of raceButtons) {
    btn.setAttribute(
      'aria-pressed',
      Number(btn.dataset['race']) === state.gamePrefs.raceToPoints ? 'true' : 'false',
    );
  }

  const strings = getUiStrings(s.language);
  const twoPlayers = state.gamePrefs.mode === '2p';
  settingsCpuField.hidden = twoPlayers;
  settingsPlayAsLabel.textContent = twoPlayers ? strings.badminton.leftPup : strings.badminton.youPlay;
  for (const btn of modeButtons) {
    btn.setAttribute('aria-pressed', btn.dataset['mode'] === state.gamePrefs.mode ? 'true' : 'false');
  }

  const tp = state.tennisPrefs;
  const tTwoPlayers = tp.mode === '2p';
  const pointsRace = tp.scoring === 'points';
  settingsTcpuField.hidden = tTwoPlayers;
  settingsTgamesField.hidden = pointsRace;
  settingsTraceField.hidden = !pointsRace;
  settingsTplayAsLabel.textContent = tTwoPlayers ? strings.badminton.leftPup : strings.badminton.youPlay;
  for (const btn of tmodeButtons) {
    btn.setAttribute('aria-pressed', btn.dataset['tmode'] === tp.mode ? 'true' : 'false');
  }
  for (const btn of tcpuButtons) {
    btn.setAttribute('aria-pressed', btn.dataset['tcpu'] === tp.cpuLevel ? 'true' : 'false');
  }
  for (const btn of traceButtons) {
    btn.setAttribute('aria-pressed', Number(btn.dataset['trace']) === tp.raceToPoints ? 'true' : 'false');
  }
  for (const btn of tscoringButtons) {
    btn.setAttribute('aria-pressed', btn.dataset['tscoring'] === tp.scoring ? 'true' : 'false');
  }
  for (const btn of tgamesButtons) {
    btn.setAttribute('aria-pressed', Number(btn.dataset['tgames']) === tp.raceToGames ? 'true' : 'false');
  }
  for (const btn of tsurfaceButtons) {
    btn.textContent = strings.tennis.surfaces[btn.dataset['tsurface'] as TennisSurface];
    btn.setAttribute('aria-pressed', btn.dataset['tsurface'] === tp.surface ? 'true' : 'false');
  }
  for (const btn of tplayAsButtons) {
    btn.setAttribute('aria-pressed', btn.dataset['tplayAs'] === tp.youPlay ? 'true' : 'false');
  }
  settingsTplayLittle.textContent = fitText(s.littleSisterName || 'Pip', 12);
  settingsTplayBig.textContent = fitText(s.bigSisterName || 'Taro', 12);
  syncControls();

  settingsPlayLittle.textContent = fitText(s.littleSisterName || 'Pip', 12);
  settingsPlayBig.textContent = fitText(s.bigSisterName || 'Taro', 12);
  for (const btn of playAsButtons) {
    btn.setAttribute(
      'aria-pressed',
      btn.dataset['playAs'] === state.gamePrefs.youPlay ? 'true' : 'false',
    );
  }
}

// ---- Controls: click a cap, press a key ------------------------------------


interface Listening {
  group: KeyGroupId;
  action: KeyAction;
}

let keyLayout: KeyLayoutMap | null = null;
let listening: Listening | null = null;
let controlsMode: GameMode | null = null;
let controlsGame: GameId | null = null;
let controlsNoteText = '';
let suppressCapClickUntil = 0;
let rebuildingControls = false;

function shownControlsGame(): GameId {
  return controlsGame ?? state.activeGame;
}

function shownControlsMode(): GameMode {
  if (controlsMode) return controlsMode;
  return shownControlsGame() === 'tennis' ? state.tennisPrefs.mode : state.gamePrefs.mode;
}

function setNote(text: string): void {
  controlsNoteText = text;
  controlsNote.textContent = text;
}

function capLabel(group: KeyGroupId, action: KeyAction): string {
  const code = state.keybindings[group]?.[action];
  return code ? keyLabel(code, keyLayout) : '';
}

function syncControls(): void {
  const t = getUiStrings(state.settings.language).controls;
  const mode = shownControlsMode();
  const game = shownControlsGame();
  for (const btn of controlsGameButtons) {
    btn.setAttribute('aria-pressed', btn.dataset['controlsGame'] === game ? 'true' : 'false');
  }
  for (const btn of controlsModeButtons) {
    btn.setAttribute('aria-pressed', btn.dataset['controlsMode'] === mode ? 'true' : 'false');
  }

  const groups = keyGroupsFor(game, mode);
  const blocks: HTMLElement[] = [];
  for (const spec of groups) {
    const block = document.createElement('div');
    block.className = 'kgroup';

    const head = document.createElement('div');
    head.className = 'kgroup-head';
    const title = document.createElement('span');
    title.textContent =
      groups.length > 1 ? (spec.player === 0 ? t.player1 : t.player2) : t.player1;
    const reset = document.createElement('button');
    reset.type = 'button';
    reset.className = 'mini';
    reset.textContent = t.reset;
    reset.addEventListener('click', () => {
      stopListening();
      void window.cornerPup
        .updateKeybindings(resetKeyGroup(state.keybindings, spec.id))
        .then((next) => {
          state = next;
          setNote(t.resetDone);
          syncUI();
        });
    });
    head.append(title, reset);

    const grid = document.createElement('div');
    grid.className = 'kgrid';
    for (const action of spec.actions) {
      const cell = document.createElement('div');
      cell.className = 'kcell';
      const name = document.createElement('span');
      name.textContent = t.actions[action];
      const cap = document.createElement('button');
      cap.type = 'button';
      cap.className = 'kcap';
      const active = listening?.group === spec.id && listening.action === action;
      cap.dataset['listening'] = active ? 'true' : 'false';
      cap.textContent = active ? t.listening : capLabel(spec.id, action);
      cap.setAttribute('aria-label', `${title.textContent} ${t.actions[action]}: ${capLabel(spec.id, action)}`);
      cap.addEventListener('click', () => {
        if (performance.now() < suppressCapClickUntil) return;
        listening = { group: spec.id, action };
        setNote(t.hint);
        syncControls();
        cap.focus();
      });
      cap.addEventListener('blur', () => {
        if (!rebuildingControls && listening?.group === spec.id && listening.action === action) {
          stopListening();
        }
      });
      cell.append(name, cap);
      grid.append(cell);
    }
    block.append(head, grid);
    blocks.push(block);
  }
  rebuildingControls = true;
  controlsGroups.replaceChildren(...blocks);
  rebuildingControls = false;
  if (listening) {
    const caps = controlsGroups.querySelectorAll<HTMLButtonElement>('.kcap[data-listening="true"]');
    caps[0]?.focus();
  }
  if (!listening && controlsNoteText === '') {
    const labels = buildKeyLabels(state.keybindings, game, mode, keyLayout);
    controlsNote.textContent = t.pauseNote(labels.pause);
  } else {
    controlsNote.textContent = controlsNoteText;
  }
}

function stopListening(): void {
  if (!listening) return;
  listening = null;
  suppressCapClickUntil = performance.now() + 250;
  syncControls();
}

window.addEventListener(
  'keydown',
  (e) => {
    if (!listening) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.repeat) return;
    const t = getUiStrings(state.settings.language).controls;
    if (e.code === 'Escape') {
      setNote(t.cancelled);
      stopListening();
      return;
    }
    const code = keyEventCode(e);
    const target = listening;
    const result = code ? bindKey(state.keybindings, target.group, target.action, code) : null;
    if (!result || result.status === 'reserved') {
      setNote(t.reservedKey);
      return;
    }
    if (result.status === 'unknown') {
      setNote(t.unknownKey);
      return;
    }
    const key = keyLabel(code!, keyLayout);
    const actionName = t.actions[target.action];
    if (result.status === 'swapped' && result.swappedWith) {
      const otherCode = result.state[result.swappedWith.group]?.[result.swappedWith.action] ?? '';
      setNote(
        t.swapped(
          actionName,
          key,
          t.actions[result.swappedWith.action],
          keyLabel(otherCode, keyLayout),
        ),
      );
    } else {
      setNote(t.bound(actionName, key));
    }
    listening = null;
    suppressCapClickUntil = performance.now() + 250;
    if (result.status === 'unchanged') {
      syncControls();
      return;
    }
    void window.cornerPup.updateKeybindings(result.state).then((next) => {
      state = next;
      syncUI();
    });
  },
  true,
);

window.addEventListener(
  'keyup',
  (e) => {
    if (listening || performance.now() < suppressCapClickUntil) {
      e.preventDefault();
    }
  },
  true,
);

for (const btn of modeButtons) {
  btn.addEventListener('click', () => {
    const mode = btn.dataset['mode'] as GameMode;
    void applyGamePrefs({ mode });
  });
}

for (const btn of controlsGameButtons) {
  btn.addEventListener('click', () => {
    stopListening();
    controlsGame = btn.dataset['controlsGame'] as GameId;
    controlsMode = null;
    setNote('');
    syncControls();
  });
}

for (const btn of controlsModeButtons) {
  btn.addEventListener('click', () => {
    stopListening();
    controlsMode = btn.dataset['controlsMode'] as GameMode;
    setNote('');
    syncControls();
  });
}

function showControlsSection(): void {
  controlsSection.scrollIntoView({ block: 'start' });
}

async function applyPatch(patch: Parameters<typeof window.cornerPup.updateSettings>[0]): Promise<void> {
  state = await window.cornerPup.updateSettings(patch);
  syncUI();
}

async function applyGamePrefs(
  patch: Parameters<typeof window.cornerPup.updateGamePrefs>[0],
): Promise<void> {
  state = await window.cornerPup.updateGamePrefs(patch);
  syncUI();
}

async function applyTennisPrefs(
  patch: Parameters<typeof window.cornerPup.updateTennisPrefs>[0],
): Promise<void> {
  state = await window.cornerPup.updateTennisPrefs(patch);
  syncUI();
}

function selectDesign(id: LittleSisterLook): void {
  if (id === state.settings.littleSisterLook) return;
  void applyPatch({ littleSisterLook: id, littleSisterColors: {} });
}

for (const btn of designButtons) {
  btn.addEventListener('click', () => {
    const id = btn.dataset['design'] as LittleSisterLook;
    selectDesign(id);
  });
  btn.addEventListener('keydown', (e) => {
    const dir =
      e.key === 'ArrowRight' || e.key === 'ArrowDown'
        ? 1
        : e.key === 'ArrowLeft' || e.key === 'ArrowUp'
          ? -1
          : 0;
    if (!dir) return;
    e.preventDefault();
    const curIdx = LITTLE_SISTER_LOOK_IDS.indexOf(state.settings.littleSisterLook);
    const nextId =
      LITTLE_SISTER_LOOK_IDS[(curIdx + dir + LITTLE_SISTER_LOOK_IDS.length) % LITTLE_SISTER_LOOK_IDS.length]!;
    selectDesign(nextId);
    const nextBtn = designButtons.find((b) => b.dataset['design'] === nextId);
    nextBtn?.focus();
  });
}

for (const btn of petNameButtons) {
  btn.addEventListener('click', () => {
    const name = btn.dataset['petName'];
    if (name) void applyPatch({ littleSisterName: name });
  });
}

petNameOwn.addEventListener('input', () => {
  const trimmed = petNameOwn.value.trim().slice(0, 16);
  void applyPatch({ littleSisterName: trimmed || 'Pip' });
});
petNameOwn.addEventListener('blur', () => syncUI());

function bindColorPicker(input: HTMLInputElement, key: 'fur' | 'ears' | 'bowTie'): void {
  input.addEventListener('input', () => {
    const hex = input.value.toUpperCase();
    const base = LITTLE_SISTER_DESIGNS[state.settings.littleSisterLook];
    const nextColors = { ...state.settings.littleSisterColors };
    if (hex === base[key]) {
      delete nextColors[key];
    } else {
      nextColors[key] = hex;
    }
    void applyPatch({ littleSisterColors: nextColors });
  });
}

bindColorPicker(colorFur, 'fur');
bindColorPicker(colorEars, 'ears');
bindColorPicker(colorBow, 'bowTie');

resetColorsBtn.addEventListener('click', () => {
  void applyPatch({ littleSisterColors: {} });
});

for (const btn of sisNameButtons) {
  btn.addEventListener('click', () => {
    const name = btn.dataset['sisName'];
    if (name) void applyPatch({ bigSisterName: name });
  });
}

sisNameOwn.addEventListener('input', () => {
  const trimmed = sisNameOwn.value.trim().slice(0, 16);
  void applyPatch({ bigSisterName: trimmed || 'Taro' });
});
sisNameOwn.addEventListener('blur', () => syncUI());

for (const btn of sisLookButtons) {
  btn.addEventListener('click', () => {
    const look = btn.dataset['sisLook'] as BigSisterLook;
    void applyPatch({ bigSisterLook: look });
  });
}

for (const btn of cornerButtons) {
  btn.addEventListener('click', () => {
    const corner = btn.dataset['corner'] as Corner;
    void applyPatch({ corner });
  });
}

for (const btn of talkButtons) {
  btn.addEventListener('click', () => {
    const talkPace = btn.dataset['talk'] as TalkPace;
    void applyPatch({ talkPace });
  });
}

for (const btn of mutedButtons) {
  btn.addEventListener('click', () => {
    const muted = btn.dataset['muted'] === 'true';
    void applyPatch({ muted });
  });
}

for (const btn of languageButtons) {
  btn.addEventListener('click', () => {
    const language = btn.dataset['language'] as Language;
    void applyPatch({ language });
  });
}

for (const btn of cpuButtons) {
  btn.addEventListener('click', () => {
    const cpuLevel = btn.dataset['cpu'] as CpuLevel;
    void applyGamePrefs({ cpuLevel });
  });
}

for (const btn of raceButtons) {
  btn.addEventListener('click', () => {
    const raceToPoints = Number(btn.dataset['race']) as RaceToPoints;
    void applyGamePrefs({ raceToPoints });
  });
}

for (const btn of playAsButtons) {
  btn.addEventListener('click', () => {
    const youPlay = btn.dataset['playAs'] as PlayAsSister;
    void applyGamePrefs({ youPlay });
  });
}

for (const btn of tmodeButtons) {
  btn.addEventListener('click', () => {
    void applyTennisPrefs({ mode: btn.dataset['tmode'] as GameMode });
  });
}

for (const btn of tcpuButtons) {
  btn.addEventListener('click', () => {
    void applyTennisPrefs({ cpuLevel: btn.dataset['tcpu'] as CpuLevel });
  });
}

for (const btn of traceButtons) {
  btn.addEventListener('click', () => {
    void applyTennisPrefs({ raceToPoints: Number(btn.dataset['trace']) as RaceToPoints });
  });
}

for (const btn of tscoringButtons) {
  btn.addEventListener('click', () => {
    void applyTennisPrefs({ scoring: btn.dataset['tscoring'] as TennisScoring });
  });
}

for (const btn of tgamesButtons) {
  btn.addEventListener('click', () => {
    void applyTennisPrefs({ raceToGames: Number(btn.dataset['tgames']) as RaceToGames });
  });
}

for (const btn of tsurfaceButtons) {
  btn.addEventListener('click', () => {
    void applyTennisPrefs({ surface: btn.dataset['tsurface'] as TennisSurface });
  });
}

for (const btn of tplayAsButtons) {
  btn.addEventListener('click', () => {
    void applyTennisPrefs({ youPlay: btn.dataset['tplayAs'] as PlayAsSister });
  });
}

async function init(): Promise<void> {
  state = await window.cornerPup.getState();
  syncUI();
  if (window.location.hash === '#controls') showControlsSection();
  window.cornerPup.onSettingsSection((section) => {
    if (section === 'controls') showControlsSection();
  });
  keyLayout = await loadKeyLayout();
  watchKeyLayout((layout) => {
    keyLayout = layout;
    syncControls();
  });
  syncControls();
  window.cornerPup.onStateChanged((next) => {
    state = next;
    syncUI();
  });
}

void init();
