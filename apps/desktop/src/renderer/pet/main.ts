import {
  canFeed,
  createDefaultState,
  getTimeOfDay,
  HUNGRY_THRESHOLD,
  type Corner,
  type PersistedState,
  type TalkCategory,
} from '@corner-pup/core';
import {
  clamp,
  drawBowl,
  drawHeadIcon,
  drawParticle,
  drawPetButtons,
  drawPup,
  drawSpeechBubble,
  ell,
  getLittleSisterPalette,
  type PetButtonId,
  type PetButtonSpec,
  type PetParticle,
  type PupEyeMode,
  type PupMouthMode,
  type SpeechBubbleState,
} from '@corner-pup/art';
import { PetAudio } from './sound.js';

const W = 260;
const H = 300;
const FLOOR = 286;
const DOZE_IDLE_SEC = 5 * 60;

import { OwnPictureCache } from '../own-picture-cache.js';

const ownPictures = new OwnPictureCache();

const canvas = document.getElementById('pet-canvas') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
const audio = new PetAudio();

let appState: PersistedState = createDefaultState(Date.now());
let lastTraySignature = '';

function nowSec(): number {
  return performance.now() / 1000;
}

function rnd(a: number, b: number): number {
  return a + Math.random() * (b - a);
}

function pick<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)]!;
}

function anchorX(corner: Corner): number {
  return corner === 'left' ? 64 : W - 64;
}

function inwardDir(): 1 | -1 {
  return appState.settings.corner === 'left' ? 1 : -1;
}

type LocalMode = 'idle' | 'eat' | 'sleep' | 'drag' | 'fall' | 'walk';

const pet = {
  x: anchorX('right'),
  y: FLOOR,
  face: -1 as 1 | -1,
  mode: 'idle' as LocalMode,
  lastTouchSec: nowSec(),
  blinkT: 2.4,
  blink: 0,
  happyT: 0,
  eatT: 0,
  munchSoundT: 0,
  hover: 0,
  hoverOn: false,
  petDist: 0,
  lastPetLineSec: -99,
  lastPetSoundSec: -99,
  bubble: null as SpeechBubbleState | null,
  parts: [] as PetParticle[],
  squash: 0,
  greeted: false,
  look: 0,
  lookT: 2.2,
  leg: 0,
  sparkT: 0.7,
};

let pointer: { x: number; y: number } | null = null;
let dragAttempt: {
  sx: number;
  sy: number;
  moved: boolean;
  pointerId: number;
} | null = null;
let lastIgnoreMouse: boolean | null = null;
const bootSec = nowSec();

function resizeCanvas(): void {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function syncTrayIcon(): void {
  const s = appState.settings;
  const sig = `${s.littleSisterLook}:${s.littleSisterColors.fur ?? ''}:${s.littleSisterColors.ears ?? ''}:${s.littleSisterColors.bowTie ?? ''}`;
  if (sig === lastTraySignature) return;
  lastTraySignature = sig;

  const iconCanvas = document.createElement('canvas');
  iconCanvas.width = 32;
  iconCanvas.height = 32;
  const ic = iconCanvas.getContext('2d');
  if (!ic) return;
  const pal = getLittleSisterPalette(s.littleSisterLook, s.littleSisterColors);
  drawHeadIcon(ic, 16, 18, 10.5, pal);
  window.cornerPup.updateTrayIcon(iconCanvas.toDataURL('image/png'));
}

function setIgnoreMouse(ignore: boolean): void {
  if (lastIgnoreMouse === ignore) return;
  lastIgnoreMouse = ignore;
  window.cornerPup.setIgnoreMouse(ignore);
}

function showBubbleText(text: string, playSound = true): void {
  if (!text) return;
  pet.bubble = { text, age: 0, life: 5.6 };
  if (playSound) audio.playTalk();
}

async function sayCategory(category: TalkCategory, playSound = true): Promise<void> {
  const text = await window.cornerPup.requestLine(category);
  showBubbleText(text, playSound);
}

function touchPet(): void {
  pet.lastTouchSec = nowSec();
  if (pet.mode === 'sleep') {
    pet.mode = 'idle';
    audio.playWake();
    void sayCategory('wake', false);
  }
}

function addHeart(): void {
  pet.parts.push({
    k: 'heart',
    x: pet.x + rnd(-16, 16),
    y: pet.y - 104,
    vx: rnd(-14, 14),
    vy: rnd(-62, -42),
    age: 0,
    life: 1.4,
    s: rnd(5, 7),
  });
}

function addSpark(): void {
  const pal = getLittleSisterPalette(
    appState.settings.littleSisterLook,
    appState.settings.littleSisterColors,
  );
  const a = rnd(-Math.PI * 1.08, Math.PI * 0.08);
  const k = rnd(0.85, 1.12);
  pet.parts.push({
    k: 'spark',
    x: pet.x + pet.face * 6 + Math.cos(a) * 52 * k,
    y: pet.y - 84 + Math.sin(a) * 46 * k,
    vx: 0,
    vy: -8,
    age: 0,
    life: rnd(0.9, 1.4),
    s: 4.4 * rnd(0.65, 1.15),
    col: pal.spark ?? '#EDB54A',
  });
}

function petHer(amount: number, burst: number): void {
  touchPet();
  pet.happyT = 1.3;
  for (let i = 0; i < burst; i++) addHeart();
  void window.cornerPup.pet(amount).then((next) => {
    appState = next;
  });

  const t = nowSec();
  if (t - pet.lastPetSoundSec > 0.35) {
    pet.lastPetSoundSec = t;
    audio.playPet();
  }
  if (t - pet.lastPetLineSec > 7 && (!pet.bubble || burst > 1)) {
    pet.lastPetLineSec = t;
    void sayCategory('petted', false);
  }
}

function startFeeding(): void {
  touchPet();
  if (pet.mode === 'eat' || pet.mode === 'walk' || pet.mode === 'drag' || pet.mode === 'fall') {
    return;
  }
  if (!canFeed(appState.needs)) {
    void sayCategory('full', true);
    return;
  }
  pet.mode = 'eat';
  pet.eatT = 2.6;
  pet.munchSoundT = 0.15;
  pet.face = inwardDir();
  pet.bubble = null;
}

function getButtons(): PetButtonSpec[] {
  const d = inwardDir();
  return [
    { id: 'pet', x: pet.x + d * 68, y: pet.y - 104 },
    { id: 'feed', x: pet.x + d * 82, y: pet.y - 62 },
    { id: 'play', x: pet.x + d * 70, y: pet.y - 20 },
  ];
}

function overPet(p: { x: number; y: number }): boolean {
  return p.x > pet.x - 46 && p.x < pet.x + 46 && p.y > pet.y - 126 && p.y < pet.y + 4;
}

function buttonAt(p: { x: number; y: number }): PetButtonId | null {
  if (pet.hover < 0.45) return null;
  for (const b of getButtons()) {
    if (Math.hypot(p.x - b.x, p.y - b.y) < 21) return b.id;
  }
  return null;
}

function overBubble(p: { x: number; y: number }): boolean {
  const box = pet.bubble?.box;
  if (!box) return false;
  return p.x >= box.x && p.x <= box.x + box.w && p.y >= box.y && p.y <= box.y + box.h;
}

function nearPetArea(p: { x: number; y: number }): boolean {
  const d = inwardDir();
  const x0 = Math.min(pet.x - 50, pet.x + d * 145);
  const x1 = Math.max(pet.x + 50, pet.x + d * 145);
  return p.x > x0 && p.x < x1 && p.y > pet.y - 140 && p.y < pet.y + 6;
}

function updateClickThrough(p: { x: number; y: number } | null): void {
  if (pet.mode === 'drag' || dragAttempt) {
    setIgnoreMouse(false);
    return;
  }
  if (!p) {
    setIgnoreMouse(true);
    return;
  }
  const hit = overPet(p) || buttonAt(p) !== null || overBubble(p);
  setIgnoreMouse(!hit);
}

function toLogical(e: PointerEvent): { x: number; y: number } {
  const r = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - r.left) * W) / Math.max(1, r.width),
    y: ((e.clientY - r.top) * H) / Math.max(1, r.height),
  };
}

canvas.addEventListener('pointerdown', (e) => {
  if (e.button === 2) {
    e.preventDefault();
    window.cornerPup.openSettings();
    return;
  }
  if (e.button !== 0) return;

  const p = toLogical(e);
  pointer = p;

  if (overBubble(p)) {
    pet.bubble = null;
    updateClickThrough(p);
    return;
  }

  const btn = buttonAt(p);
  if (btn) {
    e.preventDefault();
    if (btn === 'pet') {
      petHer(10, 3);
    } else if (btn === 'feed') {
      startFeeding();
    } else {
      touchPet();
      pet.bubble = null;
      window.cornerPup.openBadminton();
    }
    return;
  }

  if (overPet(p) && pet.mode !== 'walk' && pet.mode !== 'fall') {
    e.preventDefault();
    dragAttempt = {
      sx: p.x,
      sy: p.y,
      moved: false,
      pointerId: e.pointerId,
    };
    setIgnoreMouse(false);
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // Ignore pointer capture refusal.
    }
  }
});

canvas.addEventListener('pointermove', (e) => {
  const p = toLogical(e);
  const prev = pointer;
  pointer = p;

  pet.hoverOn = (nearPetArea(p) || overPet(p)) && pet.mode !== 'drag' && pet.mode !== 'fall';

  const btn = buttonAt(p);
  canvas.style.cursor =
    btn
      ? 'pointer'
      : overPet(p)
        ? dragAttempt?.moved
          ? 'grabbing'
          : 'grab'
        : overBubble(p)
          ? 'pointer'
          : 'default';

  if (dragAttempt) {
    const dist = Math.hypot(p.x - dragAttempt.sx, p.y - dragAttempt.sy);
    if (!dragAttempt.moved && dist > 6) {
      dragAttempt.moved = true;
      touchPet();
      pet.mode = 'drag';
      pet.bubble = null;
      window.cornerPup.dragStart(Math.round(dragAttempt.sx), Math.round(dragAttempt.sy));
    }
    if (dragAttempt.moved) {
      window.cornerPup.dragMove();
      return;
    }
  }

  updateClickThrough(p);

  if (
    prev &&
    overPet(p) &&
    pet.mode !== 'drag' &&
    pet.mode !== 'fall' &&
    pet.mode !== 'eat'
  ) {
    pet.petDist += Math.hypot(p.x - prev.x, p.y - prev.y);
    if (pet.petDist > 80) {
      pet.petDist = 0;
      petHer(5, 1);
    }
  }
});

function finishPointer(e: PointerEvent): void {
  if (!dragAttempt) return;
  const attempt = dragAttempt;
  dragAttempt = null;
  try {
    canvas.releasePointerCapture(attempt.pointerId);
  } catch {
    // Ignore if already released.
  }

  if (attempt.moved) {
    window.cornerPup.dragEnd();
  } else if (e.type === 'pointerup') {
    touchPet();
    pet.happyT = 0.9;
    addHeart();
    audio.playBoop();
    void sayCategory('boop', false);
  }
  updateClickThrough(pointer);
}

canvas.addEventListener('pointerup', finishPointer);
canvas.addEventListener('pointercancel', finishPointer);

canvas.addEventListener('pointerleave', () => {
  if (!dragAttempt) {
    pet.hoverOn = false;
    pointer = null;
    setIgnoreMouse(true);
  }
});

canvas.addEventListener('contextmenu', (e) => {
  e.preventDefault();
});

function update(dt: number, t: number): void {
  const targetX = anchorX(appState.settings.corner);
  if (Math.abs(pet.x - targetX) > 0.5) {
    pet.x += (targetX - pet.x) * Math.min(1, dt * 8);
  } else {
    pet.x = targetX;
  }

  pet.blinkT -= dt;
  if (pet.blinkT <= 0) {
    pet.blink = 0.14;
    pet.blinkT = rnd(2.2, 4.8);
  }
  pet.blink = Math.max(0, pet.blink - dt);
  pet.happyT = Math.max(0, pet.happyT - dt);
  pet.squash = Math.max(0, pet.squash - dt * 5);

  const allowHover = pet.hoverOn && pet.mode !== 'drag' && pet.mode !== 'fall';
  pet.hover = clamp(pet.hover + (allowHover ? 1 : -1) * dt * 6, 0, 1);

  pet.lookT -= dt;
  if (pet.lookT <= 0) {
    pet.look = pick([-1, 0, 0, 1]);
    pet.lookT = rnd(1.5, 4);
  }

  if (pet.mode === 'walk') {
    pet.leg += dt * 12;
  } else if (pet.mode === 'eat') {
    pet.eatT -= dt;
    pet.munchSoundT -= dt;
    if (pet.munchSoundT <= 0) {
      pet.munchSoundT = 0.34;
      audio.playMunch();
    }
    if (Math.random() < dt * 10) {
      pet.parts.push({
        k: 'crumb',
        x: pet.x + pet.face * 40 + rnd(-8, 8),
        y: pet.y - 16,
        vx: rnd(-30, 30),
        vy: rnd(-80, -30),
        age: 0,
        life: 0.7,
      });
    }
    if (pet.eatT <= 0) {
      pet.mode = 'idle';
      pet.happyT = 1.2;
      audio.playEatDone();
      void window.cornerPup.feedComplete().then((next) => {
        appState = next;
      });
      void sayCategory('eat', false);
    }
  } else if (pet.mode === 'sleep') {
    if (Math.random() < dt * 0.9) {
      pet.parts.push({
        k: 'z',
        x: pet.x + inwardDir() * 20,
        y: pet.y - 112,
        vx: inwardDir() * 8,
        vy: -18,
        age: 0,
        life: 2.4,
        s: rnd(0.85, 1.15),
      });
    }
  } else if (
    pet.mode === 'idle' &&
    t - pet.lastTouchSec > DOZE_IDLE_SEC &&
    !pet.bubble
  ) {
    pet.mode = 'sleep';
  }

  if (pet.mode !== 'sleep' && pet.mode !== 'drag' && pet.mode !== 'fall') {
    pet.sparkT -= dt;
    if (pet.sparkT <= 0) {
      pet.sparkT = pet.happyT > 0 ? rnd(0.14, 0.28) : rnd(0.95, 2.0);
      addSpark();
    }
  }

  if (pet.bubble) {
    pet.bubble.age += dt;
    if (pet.bubble.age > pet.bubble.life) {
      pet.bubble = null;
      updateClickThrough(pointer);
    }
  }

  if (!pet.greeted && t - bootSec > 1.1) {
    pet.greeted = true;
    if (appState.settings.talkPace !== 'quiet') {
      void sayCategory(getTimeOfDay(Date.now()), false);
    }
  }

  for (const p of pet.parts) {
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.k === 'crumb') p.vy += 600 * dt;
  }
  pet.parts = pet.parts.filter((p) => p.age < p.life);
}

function draw(t: number): void {
  ctx.clearRect(0, 0, W, H);
  const pal = getLittleSisterPalette(
    appState.settings.littleSisterLook,
    appState.settings.littleSisterColors,
  );

  if (pet.mode !== 'drag' && pet.mode !== 'fall') {
    ctx.fillStyle = 'rgba(30,30,40,0.16)';
    ell(ctx, pet.x, FLOOR + 1, 30, 5);
    ctx.fill();
  }

  if (pet.mode === 'eat') {
    drawBowl(ctx, pet.x + pet.face * 44, FLOOR, pet.eatT / 2.6);
  }

  const sleeping = pet.mode === 'sleep';
  const hungry = appState.needs.full < HUNGRY_THRESHOLD;
  const held = pet.mode === 'drag' || pet.mode === 'fall';
  const eyes: PupEyeMode = held
    ? 'wide'
    : sleeping
      ? 'closed'
      : pet.happyT > 0 || pet.mode === 'eat'
        ? 'happy'
        : pet.blink > 0
          ? 'closed'
          : 'open';
  const mouth: PupMouthMode =
    pet.mode === 'eat'
      ? Math.sin(t * 14) > 0
        ? 'open'
        : 'w'
      : pet.happyT > 0
        ? 'open'
        : held
          ? 'o'
          : hungry
            ? 'flat'
            : 'w';

  const pose = pet.eatT > 0 ? 'eat' : pet.happyT > 0 ? 'happy' : 'idle';

  drawPup(ctx, {
    x: pet.x,
    y: pet.y,
    s: 1,
    face: pet.face,
    pal,
    t,
    bob: sleeping ? Math.sin(t * 1.3) * 1.8 : Math.sin(t * 2.4) * 1.2,
    wag: sleeping ? 0.6 : pet.happyT > 0 ? 16 : 4,
    eyes,
    mouth,
    look: sleeping ? 0 : pet.look,
    leg: pet.leg,
    held,
    earLift: held ? 0.35 : hungry ? -0.15 : 0,
    headDip: pet.mode === 'eat' ? 9 + Math.sin(t * 14) * 3 : sleeping ? 4 : 0,
    squash: pet.squash,
    tilt: pet.mode === 'drag' ? Math.sin(t * 6) * 0.12 : 0,
    picture: ownPictures.getImage('little_sister', pose),
  });

  for (const part of pet.parts) {
    drawParticle(ctx, part);
  }

  if (pet.hover > 0.01) {
    drawPetButtons(ctx, {
      buttons: getButtons(),
      hoverAlpha: pet.hover,
      hoveredId: pointer ? buttonAt(pointer) : null,
      happy: appState.needs.happy,
      full: appState.needs.full,
      petName: appState.settings.littleSisterName,
      inward: inwardDir(),
      canvasWidth: W,
      pal,
    });
  }

  if (pet.bubble) {
    drawSpeechBubble(ctx, {
      bubble: pet.bubble,
      petX: pet.x,
      petY: pet.y,
      inward: inwardDir(),
      canvasWidth: W,
      isSleeping: sleeping,
      isEating: pet.mode === 'eat',
    });
  }
}

async function init(): Promise<void> {
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);

  appState = await window.cornerPup.getState();
  audio.setMuted(appState.settings.muted);
  pet.x = anchorX(appState.settings.corner);
  pet.face = inwardDir();
  syncTrayIcon();
  setIgnoreMouse(true);

  window.cornerPup.onStateChanged((next) => {
    appState = next;
    audio.setMuted(next.settings.muted);
    syncTrayIcon();
  });

  window.cornerPup.onPetMotion((ev) => {
    if (ev.mode === 'drag') {
      pet.mode = 'drag';
    } else if (ev.mode === 'fall') {
      pet.mode = 'fall';
    } else if (ev.mode === 'walk') {
      pet.mode = 'walk';
      if (ev.face) pet.face = ev.face;
    } else {
      pet.mode = 'idle';
      pet.face = ev.corner === 'left' ? 1 : -1;
      if (ev.landed) {
        pet.squash = 1;
        if (Math.random() < 0.65) {
          void sayCategory('dropped', true);
        }
      }
    }
  });

  window.cornerPup.onPetCommand((cmd) => {
    if (cmd.type === 'feed') {
      startFeeding();
    } else if (cmd.type === 'talk') {
      if (pet.mode === 'idle' && !pet.bubble) {
        showBubbleText(cmd.text, true);
      }
    } else if (cmd.type === 'wake') {
      touchPet();
    }
  });

  let last = nowSec();
  ownPictures.setPictures(await window.cornerPup.getOwnPictures());
  window.cornerPup.onOwnPicturesChanged((next) => {
    ownPictures.setPictures(next);
  });
  const frame = (): void => {
    const t = nowSec();
    const dt = Math.min(0.05, t - last);
    last = t;
    update(dt, t);
    draw(t);
    window.requestAnimationFrame(frame);
  };
  window.requestAnimationFrame(frame);
}

void init();
