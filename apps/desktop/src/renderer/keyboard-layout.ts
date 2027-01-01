import type { KeyLayoutMap } from '@corner-pup/core';

interface KeyboardApi {
  getLayoutMap?: () => Promise<KeyLayoutMap>;
  addEventListener?: (type: 'layoutchange', listener: () => void) => void;
}

function keyboardApi(): KeyboardApi | null {
  const kb = (navigator as Navigator & { keyboard?: KeyboardApi }).keyboard;
  return kb ?? null;
}

/**
 * The player's own keyboard layout, so a cap reads Z where a French keyboard
 * has the key that is W on a US one. Null when the window cannot say, and the
 * caps then show the US letters.
 */
export async function loadKeyLayout(): Promise<KeyLayoutMap | null> {
  try {
    const layout = await keyboardApi()?.getLayoutMap?.();
    return layout ?? null;
  } catch {
    return null;
  }
}

/** Calls `onChange` with the new layout whenever the keyboard layout changes. */
export function watchKeyLayout(onChange: (layout: KeyLayoutMap | null) => void): void {
  keyboardApi()?.addEventListener?.('layoutchange', () => {
    void loadKeyLayout().then(onChange);
  });
}
