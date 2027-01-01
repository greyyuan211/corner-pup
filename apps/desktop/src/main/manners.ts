import { execFile } from 'node:child_process';
import { powerMonitor } from 'electron';
import type { MannersState } from '@corner-pup/core';

const FULLSCREEN_CHECK_SCRIPT = [
  '$sig = \'[DllImport("shell32.dll")] public static extern int SHQueryUserNotificationState(out int state);\';',
  '$t = Add-Type -MemberDefinition $sig -Name QunsCheck -Namespace CornerPup -PassThru;',
  '$s = 0; [void]$t::SHQueryUserNotificationState([ref]$s); Write-Output $s',
].join(' ');

function queryWindowsFullscreenState(): Promise<boolean> {
  if (process.platform !== 'win32') {
    return Promise.resolve(false);
  }
  return new Promise((resolve) => {
    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-Command', FULLSCREEN_CHECK_SCRIPT],
      { timeout: 2500, windowsHide: true },
      (err, stdout) => {
        if (err) {
          resolve(false);
          return;
        }
        const code = Number.parseInt(stdout.trim(), 10);
        // 2 = QUNS_BUSY (fullscreen app), 3 = QUNS_RUNNING_D3D_FULL_SCREEN, 4 = QUNS_PRESENTATION_MODE
        resolve(code === 2 || code === 3 || code === 4);
      },
    );
  });
}

export class MannersMonitor {
  private locked = false;

  start(): void {
    powerMonitor.on('lock-screen', this.onLock);
    powerMonitor.on('unlock-screen', this.onUnlock);
  }

  stop(): void {
    powerMonitor.off('lock-screen', this.onLock);
    powerMonitor.off('unlock-screen', this.onUnlock);
  }

  private readonly onLock = (): void => {
    this.locked = true;
  };

  private readonly onUnlock = (): void => {
    this.locked = false;
  };

  async getState(): Promise<MannersState> {
    const idleSeconds = powerMonitor.getSystemIdleTime();
    if (this.locked || idleSeconds >= 300) {
      return {
        isLocked: this.locked,
        idleSeconds,
        isFullscreenAppActive: false,
      };
    }
    const isFullscreenAppActive = await queryWindowsFullscreenState();
    return {
      isLocked: this.locked,
      idleSeconds,
      isFullscreenAppActive,
    };
  }
}
