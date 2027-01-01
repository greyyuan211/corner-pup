/**
 * Player-set keys. Everything here is pure: the game window, the settings
 * window and the saved state all go through these functions, so a key means the
 * same thing everywhere.
 *
 * Keys are KeyboardEvent.code values ("KeyA", "ArrowLeft", "Space"), which name
 * a physical key. They keep working under a Chinese input method and on other
 * keyboard layouts; only the printed label depends on the layout.
 */
import type { GameMode, KeybindingsState } from './types.js';

export type KeyGame = 'badminton' | 'tennis';
export const KEY_GAMES: readonly KeyGame[] = ['badminton', 'tennis'];

export type KeyPlayer = 0 | 1;

/** Every action a key can fire. Badminton and tennis each use some of them. */
export type KeyAction = 'left' | 'right' | 'jump' | 'dive' | 'smash' | 'drop' | 'clear' | 'hit';

export const ALL_KEY_ACTIONS: readonly KeyAction[] = [
  'left',
  'right',
  'jump',
  'dive',
  'smash',
  'drop',
  'clear',
  'hit',
];

/** A game, a mode and a player, such as 'badminton:2p:1' or 'tennis:1p:0'. */
export type KeyGroupId =
  | 'badminton:1p:0'
  | 'badminton:2p:0'
  | 'badminton:2p:1'
  | 'tennis:1p:0'
  | 'tennis:2p:0'
  | 'tennis:2p:1';

export interface KeyGroupSpec {
  id: KeyGroupId;
  game: KeyGame;
  mode: GameMode;
  /** Player 1 is 0 and Player 2 is 1. A 1-player group is player 0. */
  player: KeyPlayer;
  actions: readonly KeyAction[];
}

export const BADMINTON_KEY_ACTIONS: readonly KeyAction[] = [
  'left',
  'right',
  'jump',
  'dive',
  'smash',
  'drop',
  'clear',
];

export const TENNIS_KEY_ACTIONS: readonly KeyAction[] = ['left', 'right', 'jump', 'hit', 'smash'];

export const KEY_GROUPS: readonly KeyGroupSpec[] = [
  {
    id: 'badminton:1p:0',
    game: 'badminton',
    mode: '1p',
    player: 0,
    actions: BADMINTON_KEY_ACTIONS,
  },
  {
    id: 'badminton:2p:0',
    game: 'badminton',
    mode: '2p',
    player: 0,
    actions: BADMINTON_KEY_ACTIONS,
  },
  {
    id: 'badminton:2p:1',
    game: 'badminton',
    mode: '2p',
    player: 1,
    actions: BADMINTON_KEY_ACTIONS,
  },
  {
    id: 'tennis:1p:0',
    game: 'tennis',
    mode: '1p',
    player: 0,
    actions: TENNIS_KEY_ACTIONS,
  },
  {
    id: 'tennis:2p:0',
    game: 'tennis',
    mode: '2p',
    player: 0,
    actions: TENNIS_KEY_ACTIONS,
  },
  {
    id: 'tennis:2p:1',
    game: 'tennis',
    mode: '2p',
    player: 1,
    actions: TENNIS_KEY_ACTIONS,
  },
];

export const STARTING_KEYS: Readonly<
  Record<KeyGroupId, Readonly<Partial<Record<KeyAction, string>>>>
> = {
  'badminton:1p:0': {
    left: 'KeyA',
    right: 'KeyD',
    jump: 'KeyW',
    dive: 'KeyS',
    smash: 'KeyJ',
    drop: 'KeyK',
    clear: 'KeyL',
  },
  'badminton:2p:0': {
    left: 'KeyA',
    right: 'KeyD',
    jump: 'KeyW',
    dive: 'KeyS',
    clear: 'KeyC',
    drop: 'KeyV',
    smash: 'KeyB',
  },
  'badminton:2p:1': {
    left: 'ArrowLeft',
    right: 'ArrowRight',
    jump: 'ArrowUp',
    dive: 'ArrowDown',
    smash: 'KeyJ',
    drop: 'KeyK',
    clear: 'KeyL',
  },
  'tennis:1p:0': {
    left: 'KeyA',
    right: 'KeyD',
    jump: 'KeyW',
    hit: 'KeyV',
    smash: 'KeyB',
  },
  'tennis:2p:0': {
    left: 'KeyA',
    right: 'KeyD',
    jump: 'KeyW',
    hit: 'KeyV',
    smash: 'KeyB',
  },
  'tennis:2p:1': {
    left: 'ArrowLeft',
    right: 'ArrowRight',
    jump: 'ArrowUp',
    hit: 'KeyL',
    smash: 'KeyK',
  },
};

/** The starting key for an action in a group, or '' when the group has none. */
export function startingKey(groupId: KeyGroupId, action: KeyAction): string {
  return STARTING_KEYS[groupId][action] ?? '';
}

/**
 * Extra keys for a group, active only while that group is still on its
 * starting keys. In 1-player badminton the arrows work beside A, D, W and S, as
 * they did before keys could be changed. In 1-player tennis the arrows and the
 * L, K and J keys work beside A, D, W, V and B.
 */
const ALTERNATE_KEYS: Readonly<
  Partial<Record<KeyGroupId, Readonly<Partial<Record<KeyAction, readonly string[]>>>>>
> = {
  'badminton:1p:0': {
    left: ['ArrowLeft'],
    right: ['ArrowRight'],
    jump: ['ArrowUp'],
    dive: ['ArrowDown'],
  },
  'tennis:1p:0': {
    left: ['ArrowLeft'],
    right: ['ArrowRight'],
    jump: ['ArrowUp'],
    hit: ['KeyL'],
    smash: ['KeyK', 'KeyJ'],
  },
};

/** P pauses until a player binds it to an action. Esc always pauses. */
export const PAUSE_KEY_CODE = 'KeyP';
export const ESCAPE_KEY_CODE = 'Escape';

export function keyGroupSpec(id: string): KeyGroupSpec | null {
  return KEY_GROUPS.find((g) => g.id === id) ?? null;
}

export function keyGroupsFor(game: KeyGame, mode: GameMode): readonly KeyGroupSpec[] {
  return KEY_GROUPS.filter((g) => g.game === game && g.mode === mode);
}

// ---- Which keys may be bound -------------------------------------------------

const PLAIN_CODE_RE =
  /^(Key[A-Z]|Digit[0-9]|Numpad[0-9]|Arrow(Left|Right|Up|Down)|Shift(Left|Right))$/;

const OTHER_BINDABLE_CODES: ReadonlySet<string> = new Set([
  'Space',
  'Enter',
  'Backspace',
  'Insert',
  'Delete',
  'Home',
  'End',
  'PageUp',
  'PageDown',
  'Backquote',
  'Minus',
  'Equal',
  'BracketLeft',
  'BracketRight',
  'Backslash',
  'Semicolon',
  'Quote',
  'Comma',
  'Period',
  'Slash',
  'IntlBackslash',
  'NumpadAdd',
  'NumpadSubtract',
  'NumpadMultiply',
  'NumpadDivide',
  'NumpadDecimal',
  'NumpadEnter',
  'NumpadEqual',
]);

/** Keys the game keeps for itself or that belong to Windows and the window. */
const REFUSED_CODES: ReadonlySet<string> = new Set([
  'Escape',
  'Tab',
  'ControlLeft',
  'ControlRight',
  'AltLeft',
  'AltRight',
  'MetaLeft',
  'MetaRight',
  'OSLeft',
  'OSRight',
  'ContextMenu',
  'CapsLock',
  'NumLock',
  'ScrollLock',
  'Pause',
  'PrintScreen',
  'Fn',
  'FnLock',
  'Lang1',
  'Lang2',
  'Convert',
  'NonConvert',
  'KanaMode',
]);

const FUNCTION_KEY_RE = /^F([1-9]|1[0-9]|2[0-4])$/;

export type KeyRefusal = 'reserved' | 'unknown';

/** Why a key cannot be bound, or null when it can. */
export function keyRefusal(code: unknown): KeyRefusal | null {
  if (typeof code !== 'string' || code.length === 0) return 'unknown';
  if (REFUSED_CODES.has(code) || FUNCTION_KEY_RE.test(code)) return 'reserved';
  if (PLAIN_CODE_RE.test(code) || OTHER_BINDABLE_CODES.has(code)) return null;
  return 'unknown';
}

export function isBindableKeyCode(code: unknown): code is string {
  return keyRefusal(code) === null;
}

// ---- Building, checking and saving the bindings ----------------------------

function startingGroup(spec: KeyGroupSpec): Record<string, string> {
  const out: Record<string, string> = {};
  for (const action of spec.actions) out[action] = startingKey(spec.id, action);
  return out;
}

export function createDefaultKeybindings(): KeybindingsState {
  const out: KeybindingsState = {};
  for (const spec of KEY_GROUPS) out[spec.id] = startingGroup(spec);
  return out;
}

function cloneBindings(state: KeybindingsState): KeybindingsState {
  const out: KeybindingsState = {};
  for (const [id, group] of Object.entries(state)) out[id] = { ...group };
  return out;
}

export type KeyBindStatus = 'bound' | 'swapped' | 'unchanged' | 'reserved' | 'unknown';

export interface KeyBindResult {
  state: KeybindingsState;
  status: KeyBindStatus;
  /** Set when status is 'swapped': the action that took this action's old key. */
  swappedWith?: { group: KeyGroupId; action: KeyAction };
}

/**
 * Binds a key to an action. When another action in the same game and mode
 * already uses that key, the two actions trade keys, so no key ever fires two
 * actions. Esc, Tab, the Windows key and other system keys are refused.
 */
export function bindKey(
  state: KeybindingsState,
  groupId: KeyGroupId,
  action: KeyAction,
  code: string,
): KeyBindResult {
  const spec = keyGroupSpec(groupId);
  if (!spec || !spec.actions.includes(action)) return { state, status: 'unknown' };
  const refusal = keyRefusal(code);
  if (refusal) return { state, status: refusal };

  const current = state[groupId]?.[action];
  if (current === code) return { state, status: 'unchanged' };

  const next = cloneBindings(state);
  const sameMode = keyGroupsFor(spec.game, spec.mode);
  let swappedWith: KeyBindResult['swappedWith'];
  for (const other of sameMode) {
    for (const otherAction of other.actions) {
      if (other.id === groupId && otherAction === action) continue;
      if (next[other.id]?.[otherAction] === code) {
        const group = next[other.id] ?? (next[other.id] = startingGroup(other));
        if (current !== undefined) group[otherAction] = current;
        swappedWith = { group: other.id, action: otherAction };
      }
    }
  }
  const target = next[groupId] ?? (next[groupId] = startingGroup(spec));
  target[action] = code;
  return swappedWith
    ? { state: next, status: 'swapped', swappedWith }
    : { state: next, status: 'bound' };
}

/**
 * Puts one group back on its starting keys. A key that another player in the
 * same mode has since taken moves to this group and that player's action takes
 * the key it left behind.
 */
export function resetKeyGroup(state: KeybindingsState, groupId: KeyGroupId): KeybindingsState {
  const spec = keyGroupSpec(groupId);
  if (!spec) return state;
  let next = state;
  for (const action of spec.actions) {
    next = bindKey(next, groupId, action, startingKey(groupId, action)).state;
  }
  return next;
}

export function isGroupAtStart(state: KeybindingsState, groupId: KeyGroupId): boolean {
  const spec = keyGroupSpec(groupId);
  if (!spec) return true;
  return spec.actions.every((a) => state[groupId]?.[a] === startingKey(groupId, a));
}

/**
 * Builds valid bindings from whatever was saved, such as a state.json from
 * before keys could be changed (nothing saved), a hand-edited file, or the
 * custom_keys a preview sends. Anything missing or invalid keeps its starting
 * key, and a saved clash is settled by the same swap a player would get.
 */
export function sanitizeKeybindings(raw: unknown): KeybindingsState {
  let state = createDefaultKeybindings();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return state;
  const saved = raw as Record<string, unknown>;

  for (const spec of KEY_GROUPS) {
    const group = saved[spec.id];
    if (!group || typeof group !== 'object' || Array.isArray(group)) continue;
    const rec = group as Record<string, unknown>;
    for (const action of spec.actions) {
      const code = rec[action];
      if (typeof code === 'string') state = bindKey(state, spec.id, action, code).state;
    }
  }
  return state;
}

// ---- Turning a pressed key into a game action ------------------------------

export type KeyRoute =
  | { type: 'pause' }
  | { type: 'action'; player: KeyPlayer; action: KeyAction };

/**
 * A code for a typed character, for the rare key event that carries no code.
 * It assumes the standard US letter and digit positions.
 */
export function keyCodeFromChar(key: unknown): string | null {
  if (typeof key !== 'string' || key.length !== 1) return null;
  if (/^[a-z]$/i.test(key)) return `Key${key.toUpperCase()}`;
  if (/^[0-9]$/.test(key)) return `Digit${key}`;
  if (key === ' ') return 'Space';
  return null;
}

/** The code to use for a key event: its own code, else one from its character. */
export function keyEventCode(e: { code?: string; key?: string }): string | null {
  if (typeof e.code === 'string' && e.code !== '' && e.code !== 'Unidentified') return e.code;
  return keyCodeFromChar(e.key);
}

function isPauseFree(state: KeybindingsState, game: KeyGame, mode: GameMode): boolean {
  for (const spec of keyGroupsFor(game, mode)) {
    for (const action of spec.actions) {
      if (state[spec.id]?.[action] === PAUSE_KEY_CODE) return false;
    }
  }
  return true;
}

/** True when P pauses: nobody has bound it to an action in this mode. */
export function pausesOnP(state: KeybindingsState, game: KeyGame, mode: GameMode): boolean {
  return isPauseFree(state, game, mode);
}

/** What a pressed key does in a game and mode, or null when it does nothing. */
export function resolveKeyCode(
  state: KeybindingsState,
  game: KeyGame,
  mode: GameMode,
  code: string,
): KeyRoute | null {
  if (code === ESCAPE_KEY_CODE) return { type: 'pause' };

  const groups = keyGroupsFor(game, mode);
  for (const spec of groups) {
    for (const action of spec.actions) {
      if (state[spec.id]?.[action] === code) {
        return { type: 'action', player: spec.player, action };
      }
    }
  }
  for (const spec of groups) {
    if (!isGroupAtStart(state, spec.id)) continue;
    const alternates = ALTERNATE_KEYS[spec.id];
    if (!alternates) continue;
    for (const action of spec.actions) {
      if (alternates[action]?.includes(code)) {
        return { type: 'action', player: spec.player, action };
      }
    }
  }
  if (code === PAUSE_KEY_CODE && isPauseFree(state, game, mode)) return { type: 'pause' };
  return null;
}

// ---- Labels ------------------------------------------------------------------

const SPECIAL_LABELS: Readonly<Record<string, string>> = {
  ArrowLeft: '←',
  ArrowRight: '→',
  ArrowUp: '↑',
  ArrowDown: '↓',
  Space: 'Space',
  Enter: 'Enter',
  Backspace: 'Backspace',
  Insert: 'Ins',
  Delete: 'Del',
  PageUp: 'PgUp',
  PageDown: 'PgDn',
  ShiftLeft: 'Shift',
  ShiftRight: 'Shift',
  NumpadAdd: 'Num +',
  NumpadSubtract: 'Num -',
  NumpadMultiply: 'Num *',
  NumpadDivide: 'Num /',
  NumpadDecimal: 'Num .',
  NumpadEnter: 'Num Enter',
  NumpadEqual: 'Num =',
  Escape: 'Esc',
};

/** The layout names a browser gives: KeyboardEvent.code to the character typed. */
export type KeyLayoutMap = ReadonlyMap<string, string>;

/**
 * The cap label for a key. The layout map, when the browser has one, gives the
 * printed letter on the player's own layout, such as Z on a French keyboard
 * for the key that is KeyW on a US one.
 */
export function keyLabel(code: string, layout?: KeyLayoutMap | null): string {
  const special = SPECIAL_LABELS[code];
  if (special) return special;
  const typed = layout?.get(code);
  if (typed && typed.length > 0 && typed.length <= 2) return typed.toUpperCase();
  const key = /^Key([A-Z])$/.exec(code);
  if (key) return key[1]!;
  const digit = /^Digit([0-9])$/.exec(code);
  if (digit) return digit[1]!;
  const pad = /^Numpad([0-9])$/.exec(code);
  if (pad) return `Num ${pad[1]}`;
  const punct: Record<string, string> = {
    Backquote: '`',
    Minus: '-',
    Equal: '=',
    BracketLeft: '[',
    BracketRight: ']',
    Backslash: '\\',
    Semicolon: ';',
    Quote: "'",
    Comma: ',',
    Period: '.',
    Slash: '/',
    IntlBackslash: '\\',
  };
  return punct[code] ?? code;
}

export interface KeyLabels {
  /** The key that pauses: P while it is free, else Esc. */
  pause: string;
  /** Labels per player, in player order. One entry in 1-player mode. */
  players: ReadonlyArray<Readonly<Record<KeyAction, string>>>;
}

export function buildKeyLabels(
  state: KeybindingsState,
  game: KeyGame,
  mode: GameMode,
  layout?: KeyLayoutMap | null,
): KeyLabels {
  const players: Array<Record<KeyAction, string>> = [];
  for (const spec of keyGroupsFor(game, mode)) {
    // An action the game does not use has an empty label.
    const labels = Object.fromEntries(ALL_KEY_ACTIONS.map((a) => [a, ''])) as Record<
      KeyAction,
      string
    >;
    for (const action of spec.actions) {
      const code = state[spec.id]?.[action] ?? startingKey(spec.id, action);
      labels[action] = keyLabel(code, layout);
    }
    players[spec.player] = labels;
  }
  return {
    pause: isPauseFree(state, game, mode) ? keyLabel(PAUSE_KEY_CODE, layout) : 'Esc',
    players,
  };
}
