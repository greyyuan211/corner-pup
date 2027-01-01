import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { hydratePersistedState, type Language, type PersistedState } from '@corner-pup/core';

export const STATE_FILENAME = 'corner-pup-state.json';

export function getStateFilePath(userDataDir: string): string {
  return join(userDataDir, STATE_FILENAME);
}

export function loadPersistedState(
  userDataDir: string,
  nowMs: number = Date.now(),
  defaultLanguage?: Language,
): PersistedState {
  const filePath = getStateFilePath(userDataDir);
  try {
    const rawText = readFileSync(filePath, 'utf8');
    const parsed: unknown = JSON.parse(rawText);
    return hydratePersistedState(parsed, nowMs, defaultLanguage);
  } catch {
    return hydratePersistedState(null, nowMs, defaultLanguage);
  }
}

export function savePersistedState(userDataDir: string, state: PersistedState): void {
  mkdirSync(userDataDir, { recursive: true });
  const filePath = getStateFilePath(userDataDir);
  const tmpPath = `${filePath}.tmp`;
  writeFileSync(tmpPath, `${JSON.stringify(state, null, 2)}\n`, 'utf8');
  renameSync(tmpPath, filePath);
}
