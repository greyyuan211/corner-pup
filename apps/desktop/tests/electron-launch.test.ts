import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';

const require = createRequire(import.meta.url);
const electronBinary = require('electron') as unknown as string;

const DESKTOP_ROOT = resolve(__dirname, '..');
const BUILT_MAIN = join(DESKTOP_ROOT, 'out', 'main', 'index.js');

interface SmokeResult {
  ready: boolean;
  bounds: { x: number; y: number; width: number; height: number };
  contentBounds: { x: number; y: number; width: number; height: number };
  workArea: { x: number; y: number; width: number; height: number };
  alwaysOnTop: boolean;
  focusable: boolean;
  visible: boolean;
  trayCreated: boolean;
  stateFileExists: boolean;
  settings: {
    littleSisterName: string;
    littleSisterLook: string;
    corner: string;
  };
  gamePrefs: {
    mode: string;
    cpuLevel: string;
    raceToPoints: number;
    youPlay: string;
  };
  keybindings: Record<string, Record<string, string>>;
  activeGame: string;
  tennisPrefs: {
    mode: string;
    cpuLevel: string;
    scoring: string;
    raceToGames: number;
    raceToPoints: number;
    surface: string;
    youPlay: string;
  };
  game: {
    firstGame: string;
    switchedGame: string;
    activeGameAfterSwitch: string;
    sameWindowAfterSwitch: boolean;
    bounds: { x: number; y: number; width: number; height: number };
    alwaysOnTop: boolean;
    focusable: boolean;
    visible: boolean;
    petHiddenWhilePlaying: boolean;
    petRestoredAfterClose: boolean;
  } | null;
}

describe('Electron corner window launch check (BIB-6 spec)', () => {
  it('opens the 260x300 always-on-top non-focusable corner window and saves state JSON', () => {
    expect(existsSync(BUILT_MAIN)).toBe(true);

    const userDataDir = mkdtempSync(join(tmpdir(), 'corner-pup-launch-'));
    try {
      const args = [DESKTOP_ROOT, `--user-data-dir=${userDataDir}`];
      if (process.env['CI']) {
        args.push('--disable-gpu');
      }

      const proc = spawnSync(electronBinary, args, {
        cwd: DESKTOP_ROOT,
        env: {
          ...process.env,
          CORNER_PUP_SMOKE_TEST: '1',
          ELECTRON_ENABLE_LOGGING: '1',
        },
        timeout: 25_000,
        encoding: 'utf8',
      });

      expect(proc.error).toBeUndefined();
      expect(proc.status).toBe(0);

      const smokePath = join(userDataDir, 'smoke-result.json');
      expect(existsSync(smokePath)).toBe(true);

      const result = JSON.parse(readFileSync(smokePath, 'utf8')) as SmokeResult;
      expect(result.ready).toBe(true);
      // Windows fractional DPI scaling can adjust Win32 bounds by a few DIP.
      expect(Math.abs(result.bounds.width - 260)).toBeLessThanOrEqual(8);
      expect(Math.abs(result.bounds.height - 300)).toBeLessThanOrEqual(8);
      expect(
        Math.abs(result.bounds.x - (result.workArea.x + result.workArea.width - 260)),
      ).toBeLessThanOrEqual(8);
      expect(
        Math.abs(result.bounds.y - (result.workArea.y + result.workArea.height - 300)),
      ).toBeLessThanOrEqual(8);
      expect(result.alwaysOnTop).toBe(true);
      expect(result.focusable).toBe(false);
      expect(result.visible).toBe(true);
      expect(result.trayCreated).toBe(true);
      expect(result.stateFileExists).toBe(true);
      expect(result.settings.littleSisterName).toBe('Pip');
      expect(result.settings.littleSisterLook).toBe('rosebud');
      expect(result.settings.corner).toBe('right');
      // A first launch starts on the BIB-25 preview picks: 2 players, Normal, race to 7.
      expect(result.gamePrefs.mode).toBe('2p');
      expect(result.gamePrefs.cpuLevel).toBe('normal');
      expect(result.gamePrefs.raceToPoints).toBe(7);
      expect(result.gamePrefs.youPlay).toBe('little_sister');
      // Keys start as planned: 1 player A/D W S J K L, 2 players C V B and the arrows.
      expect(result.keybindings['badminton:1p:0']).toMatchObject({
        left: 'KeyA',
        smash: 'KeyJ',
        drop: 'KeyK',
        clear: 'KeyL',
      });
      expect(result.keybindings['badminton:2p:0']).toMatchObject({ clear: 'KeyC', smash: 'KeyB' });
      expect(result.keybindings['badminton:2p:1']).toMatchObject({
        left: 'ArrowLeft',
        smash: 'KeyJ',
      });

      // Tennis starts on the BIB-25 preview picks and has its own keys.
      expect(result.tennisPrefs).toEqual({
        mode: '2p',
        cpuLevel: 'normal',
        scoring: 'tennis',
        raceToGames: 3,
        raceToPoints: 7,
        surface: 'grass',
        youPlay: 'little_sister',
      });
      expect(result.keybindings['tennis:1p:0']).toMatchObject({ hit: 'KeyV', smash: 'KeyB' });
      expect(result.keybindings['tennis:2p:1']).toMatchObject({
        left: 'ArrowLeft',
        hit: 'KeyL',
        smash: 'KeyK',
      });

      expect(result.game).not.toBeNull();
      const game = result.game!;
      // The overlay opens on the saved game, then the other game swaps into the same window.
      expect(game.firstGame).toBe('tennis');
      expect(game.switchedGame).toBe('badminton');
      expect(game.activeGameAfterSwitch).toBe('badminton');
      expect(game.sameWindowAfterSwitch).toBe(true);
      const expectedOverlayHeight = Math.round(result.workArea.height * 0.45);
      expect(Math.abs(game.bounds.width - result.workArea.width)).toBeLessThanOrEqual(8);
      expect(Math.abs(game.bounds.height - expectedOverlayHeight)).toBeLessThanOrEqual(8);
      expect(
        Math.abs(
          game.bounds.y -
            (result.workArea.y + result.workArea.height - expectedOverlayHeight),
        ),
      ).toBeLessThanOrEqual(8);
      expect(game.alwaysOnTop).toBe(true);
      expect(game.focusable).toBe(true);
      expect(game.visible).toBe(true);
      expect(game.petHiddenWhilePlaying).toBe(true);
      expect(game.petRestoredAfterClose).toBe(true);
    } finally {
      rmSync(userDataDir, { recursive: true, force: true });
    }
  });
});
