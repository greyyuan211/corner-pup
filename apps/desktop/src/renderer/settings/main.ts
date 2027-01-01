import {
  BIG_SISTER_PRESET_NAMES,
  createDefaultState,
  createEmptyOwnPictures,
  LITTLE_SISTER_DESIGNS,
  LITTLE_SISTER_LOOK_IDS,
  LITTLE_SISTER_PRESET_NAMES,
  PICTURE_POSES,
  PICTURE_SISTERS,
  resolveLittleSisterColors,
  resolveOwnPicture,
  type BigSisterLook,
  type Corner,
  type CpuLevel,
  type LittleSisterLook,
  type OwnPicturesBySister,
  type PersistedState,
  type PicturePose,
  type PictureSister,
  type PlayAsSister,
  type RaceToPoints,
  type TalkPace,
} from '@corner-pup/core';
import { drawBigSisterTile, drawDesignTile, fitText } from '@corner-pup/art';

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
const cpuButtons = Array.from(
  document.querySelectorAll<HTMLButtonElement>('[data-cpu]'),
);
const raceButtons = Array.from(
  document.querySelectorAll<HTMLButtonElement>('[data-race]'),
);
const playAsButtons = Array.from(
  document.querySelectorAll<HTMLButtonElement>('[data-play-as]'),
);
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

function syncUI(): void {
  const s = state.settings;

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

  settingsPlayLittle.textContent = fitText(s.littleSisterName || 'Pip', 12);
  settingsPlayBig.textContent = fitText(s.bigSisterName || 'Pepper', 12);
  for (const btn of playAsButtons) {
    btn.setAttribute(
      'aria-pressed',
      btn.dataset['playAs'] === state.gamePrefs.youPlay ? 'true' : 'false',
    );
  }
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
  void applyPatch({ bigSisterName: trimmed || 'Pepper' });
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

let ownPictures: OwnPicturesBySister = createEmptyOwnPictures();

const POSE_LABELS: Record<PicturePose, string> = {
  idle: 'Idle',
  happy: 'Happy',
  eat: 'Eat',
  play: 'Play',
};

function setOwnPictureError(sister: PictureSister, message: string): void {
  const el = document.getElementById(
    sister === 'little_sister' ? 'own-pics-error-little' : 'own-pics-error-big',
  );
  if (el) {
    el.textContent = message;
  }
}

function renderOwnPictures(): void {
  for (const sister of PICTURE_SISTERS) {
    const grid = document.querySelector<HTMLElement>(`[data-sister-grid="${sister}"]`);
    const clearBtn = document.querySelector<HTMLButtonElement>(`[data-clear-sister="${sister}"]`);
    if (!grid) continue;

    const sisterPics = ownPictures[sister];
    const hasAny = PICTURE_POSES.some((pose) => Boolean(sisterPics[pose]));
    if (clearBtn) {
      clearBtn.disabled = !hasAny;
    }

    grid.innerHTML = '';
    for (const pose of PICTURE_POSES) {
      const slot = document.createElement('div');
      slot.className = 'own-pic-slot';

      const thumb = document.createElement('div');
      thumb.className = 'own-pic-thumb';
      const direct = sisterPics[pose];
      const resolved = resolveOwnPicture(sisterPics, pose);
      if (direct) {
        const img = document.createElement('img');
        img.src = direct;
        img.alt = `${sister} ${pose}`;
        thumb.appendChild(img);
      } else if (resolved) {
        thumb.textContent = 'Uses Idle';
      } else {
        thumb.textContent = 'Drawn pup';
      }

      const label = document.createElement('span');
      label.className = 'own-pic-label';
      label.textContent = POSE_LABELS[pose];

      const actions = document.createElement('div');
      actions.className = 'own-pic-actions';

      const chooseBtn = document.createElement('button');
      chooseBtn.type = 'button';
      chooseBtn.className = 'mini';
      chooseBtn.textContent = direct ? 'Change' : 'Choose';
      chooseBtn.addEventListener('click', () => {
        setOwnPictureError(sister, '');
        void window.cornerPup.pickOwnPicture(sister, pose).then((res) => {
          ownPictures = res.pictures;
          if (!res.ok) {
            setOwnPictureError(sister, res.error);
          }
          renderOwnPictures();
        });
      });

      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'mini';
      removeBtn.textContent = 'Remove';
      removeBtn.disabled = !direct;
      removeBtn.addEventListener('click', () => {
        setOwnPictureError(sister, '');
        void window.cornerPup.removeOwnPicture(sister, pose).then((next) => {
          ownPictures = next;
          renderOwnPictures();
        });
      });

      actions.append(chooseBtn, removeBtn);
      slot.append(thumb, label, actions);
      grid.appendChild(slot);
    }
  }
}

for (const sister of PICTURE_SISTERS) {
  const clearBtn = document.querySelector<HTMLButtonElement>(`[data-clear-sister="${sister}"]`);
  clearBtn?.addEventListener('click', () => {
    setOwnPictureError(sister, '');
    void window.cornerPup.clearSisterOwnPictures(sister).then((next) => {
      ownPictures = next;
      renderOwnPictures();
    });
  });
}

async function init(): Promise<void> {
  state = await window.cornerPup.getState();
  ownPictures = await window.cornerPup.getOwnPictures();
  syncUI();
  renderOwnPictures();
  window.cornerPup.onStateChanged((next) => {
    state = next;
    syncUI();
  });
  window.cornerPup.onOwnPicturesChanged((next) => {
    ownPictures = next;
    renderOwnPictures();
  });
}

void init();
