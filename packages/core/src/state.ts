import {
  BIG_SISTER_LOOK_IDS,
  createDefaultState,
  DEFAULT_GAME_PREFS,
  DEFAULT_SETTINGS,
  LITTLE_SISTER_DESIGNS,
  LITTLE_SISTER_LOOK_IDS,
  MAX_NAME_LENGTH,
} from './defaults.js';
import { isLanguage } from './i18n.js';
import { sanitizeKeybindings } from './keybindings.js';
import { clampNeed, drainNeeds } from './needs.js';
import type {
  BigSisterLook,
  Corner,
  CornerPupSettings,
  CpuLevel,
  GameMode,
  Language,
  LittleSisterColorOverrides,
  LittleSisterColors,
  LittleSisterLook,
  PersistedState,
  PlayAsSister,
  RaceToPoints,
  TalkPace,
} from './types.js';

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function isHexColor(value: unknown): value is string {
  return typeof value === 'string' && HEX_COLOR_RE.test(value);
}

export function normalizeHex(value: string): string {
  return value.toUpperCase();
}

export function sanitizeName(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim().slice(0, MAX_NAME_LENGTH);
  return trimmed.length > 0 ? trimmed : fallback;
}

export function isLittleSisterLook(value: unknown): value is LittleSisterLook {
  return typeof value === 'string' && (LITTLE_SISTER_LOOK_IDS as readonly string[]).includes(value);
}

export function isBigSisterLook(value: unknown): value is BigSisterLook {
  return typeof value === 'string' && (BIG_SISTER_LOOK_IDS as readonly string[]).includes(value);
}

export function isCorner(value: unknown): value is Corner {
  return value === 'left' || value === 'right';
}

export function isTalkPace(value: unknown): value is TalkPace {
  return value === 'quiet' || value === 'sometimes' || value === 'chatty';
}

export function isGameMode(value: unknown): value is GameMode {
  return value === '1p' || value === '2p';
}

export function isCpuLevel(value: unknown): value is CpuLevel {
  return value === 'easy' || value === 'normal' || value === 'hard';
}

export function isRaceToPoints(value: unknown): value is RaceToPoints {
  return value === 7 || value === 11 || value === 21;
}

export function isPlayAsSister(value: unknown): value is PlayAsSister {
  return value === 'little_sister' || value === 'big_sister';
}

export function sanitizeLittleSisterColors(
  look: LittleSisterLook,
  raw: unknown,
): LittleSisterColorOverrides {
  if (!raw || typeof raw !== 'object') return {};
  const rec = raw as Record<string, unknown>;
  const base = LITTLE_SISTER_DESIGNS[look];
  const out: LittleSisterColorOverrides = {};

  if (isHexColor(rec['fur']) && normalizeHex(rec['fur']) !== base.fur) {
    out.fur = normalizeHex(rec['fur']);
  }
  if (isHexColor(rec['ears']) && normalizeHex(rec['ears']) !== base.ears) {
    out.ears = normalizeHex(rec['ears']);
  }
  const rawBow = rec['bowTie'] ?? rec['bow_tie'];
  if (isHexColor(rawBow) && normalizeHex(rawBow) !== base.bowTie) {
    out.bowTie = normalizeHex(rawBow);
  }
  return out;
}

export function resolveLittleSisterColors(
  look: LittleSisterLook,
  overrides?: LittleSisterColorOverrides,
): LittleSisterColors {
  const base = LITTLE_SISTER_DESIGNS[look];
  return {
    fur: overrides?.fur && isHexColor(overrides.fur) ? normalizeHex(overrides.fur) : base.fur,
    ears: overrides?.ears && isHexColor(overrides.ears) ? normalizeHex(overrides.ears) : base.ears,
    bowTie:
      overrides?.bowTie && isHexColor(overrides.bowTie)
        ? normalizeHex(overrides.bowTie)
        : base.bowTie,
  };
}

// Earlier builds shipped the big sister as Pepper in a Charcoal look, which
// are retired. A saved 'charcoal' look falls back to the default Taro look,
// and Pepper saved beside it moves to Taro too. Only saved state from those
// builds can hold 'charcoal', so a Pepper chosen later is kept.
const RETIRED_BIG_SISTER = { name: 'Pepper', look: 'charcoal' } as const;

function hydrateBigSisterName(rawName: unknown, rawLook: unknown): string {
  const name = sanitizeName(rawName, DEFAULT_SETTINGS.bigSisterName);
  const retired = rawLook === RETIRED_BIG_SISTER.look && name === RETIRED_BIG_SISTER.name;
  return retired ? DEFAULT_SETTINGS.bigSisterName : name;
}

/**
 * Builds a valid state from whatever was saved. `defaultLanguage` is used when
 * no language was saved yet, such as on first launch.
 */
export function hydratePersistedState(
  raw: unknown,
  nowMs: number,
  defaultLanguage: Language = DEFAULT_SETTINGS.language,
): PersistedState {
  const fallback = createDefaultState(nowMs, defaultLanguage);
  if (!raw || typeof raw !== 'object') {
    return fallback;
  }

  const root = raw as Record<string, unknown>;
  const rawSettings = (root['settings'] && typeof root['settings'] === 'object'
    ? root['settings']
    : {}) as Record<string, unknown>;
  const rawNeeds = (root['needs'] && typeof root['needs'] === 'object'
    ? root['needs']
    : {}) as Record<string, unknown>;
  const rawStats = (root['stats'] && typeof root['stats'] === 'object'
    ? root['stats']
    : {}) as Record<string, unknown>;
  const rawGamePrefs = (root['gamePrefs'] && typeof root['gamePrefs'] === 'object'
    ? root['gamePrefs']
    : {}) as Record<string, unknown>;

  const littleSisterLook: LittleSisterLook = isLittleSisterLook(rawSettings['littleSisterLook'])
    ? rawSettings['littleSisterLook']
    : DEFAULT_SETTINGS.littleSisterLook;

  const settings: CornerPupSettings = {
    littleSisterName: sanitizeName(
      rawSettings['littleSisterName'],
      DEFAULT_SETTINGS.littleSisterName,
    ),
    littleSisterLook,
    littleSisterColors: sanitizeLittleSisterColors(
      littleSisterLook,
      rawSettings['littleSisterColors'],
    ),
    bigSisterName: hydrateBigSisterName(
      rawSettings['bigSisterName'],
      rawSettings['bigSisterLook'],
    ),
    bigSisterLook: isBigSisterLook(rawSettings['bigSisterLook'])
      ? rawSettings['bigSisterLook']
      : DEFAULT_SETTINGS.bigSisterLook,
    corner: isCorner(rawSettings['corner']) ? rawSettings['corner'] : DEFAULT_SETTINGS.corner,
    talkPace: isTalkPace(rawSettings['talkPace'])
      ? rawSettings['talkPace']
      : DEFAULT_SETTINGS.talkPace,
    muted: typeof rawSettings['muted'] === 'boolean' ? rawSettings['muted'] : DEFAULT_SETTINGS.muted,
    startWithWindows:
      typeof rawSettings['startWithWindows'] === 'boolean'
        ? rawSettings['startWithWindows']
        : DEFAULT_SETTINGS.startWithWindows,
    language: isLanguage(rawSettings['language']) ? rawSettings['language'] : defaultLanguage,
  };

  const savedUpdatedAt =
    typeof rawNeeds['lastUpdatedAt'] === 'number' && Number.isFinite(rawNeeds['lastUpdatedAt'])
      ? rawNeeds['lastUpdatedAt']
      : nowMs;
  const savedFull =
    typeof rawNeeds['full'] === 'number' && Number.isFinite(rawNeeds['full'])
      ? clampNeed(rawNeeds['full'])
      : fallback.needs.full;
  const savedHappy =
    typeof rawNeeds['happy'] === 'number' && Number.isFinite(rawNeeds['happy'])
      ? clampNeed(rawNeeds['happy'])
      : fallback.needs.happy;

  const needs = drainNeeds(
    {
      full: savedFull,
      happy: savedHappy,
      lastUpdatedAt: savedUpdatedAt,
    },
    nowMs,
  );

  const bestRally =
    typeof rawStats['bestRally'] === 'number' &&
    Number.isFinite(rawStats['bestRally']) &&
    rawStats['bestRally'] >= 0
      ? Math.floor(rawStats['bestRally'])
      : 0;
  const wins =
    typeof rawStats['wins'] === 'number' &&
    Number.isFinite(rawStats['wins']) &&
    rawStats['wins'] >= 0
      ? Math.floor(rawStats['wins'])
      : 0;

  // A state saved before 2-player mode has no mode: that player was playing the
  // computer, so it stays 1 player. Only a first launch starts on the default.
  const gamePrefs = {
    mode: isGameMode(rawGamePrefs['mode']) ? rawGamePrefs['mode'] : ('1p' as const),
    cpuLevel: isCpuLevel(rawGamePrefs['cpuLevel'])
      ? rawGamePrefs['cpuLevel']
      : DEFAULT_GAME_PREFS.cpuLevel,
    raceToPoints: isRaceToPoints(rawGamePrefs['raceToPoints'])
      ? rawGamePrefs['raceToPoints']
      : DEFAULT_GAME_PREFS.raceToPoints,
    youPlay: isPlayAsSister(rawGamePrefs['youPlay'])
      ? rawGamePrefs['youPlay']
      : DEFAULT_GAME_PREFS.youPlay,
  };

  return {
    version: 1,
    settings,
    needs,
    stats: { bestRally, wins },
    gamePrefs,
    keybindings: sanitizeKeybindings(root['keybindings']),
  };
}
