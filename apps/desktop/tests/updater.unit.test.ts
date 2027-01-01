import { EventEmitter } from 'node:events';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  startAutoUpdates,
  UPDATE_CHECK_INTERVAL_MS,
  type UpdateCheckLike,
  type UpdaterLike,
} from '../src/main/updater';

// BIB-10: installed copies check the public release feed at start and every
// 6 hours, download in the background and install when the app quits.
const SIX_HOURS_MS = 21_600_000;

class FakeUpdater extends EventEmitter implements UpdaterLike {
  autoDownload = false;
  autoInstallOnAppQuit = false;
  checks = 0;
  outcome: 'no-update' | 'offline' | 'download-fails' = 'no-update';

  checkForUpdates(): Promise<UpdateCheckLike | null> {
    this.checks += 1;
    if (this.outcome === 'offline') {
      const error = new Error('net::ERR_INTERNET_DISCONNECTED');
      this.emit('error', error);
      return Promise.reject(error);
    }
    if (this.outcome === 'download-fails') {
      // Like electron-updater with autoDownload on: the check resolves with the
      // download already started, and the download rejects after emitting 'error'.
      const error = new Error(
        'Cannot download "http://127.0.0.1/Corner-Pup-Setup-0.2.0.exe", status 404: Not Found',
      );
      const downloadPromise = new Promise<string[]>((_resolve, reject) => {
        setTimeout(() => {
          this.emit('error', error);
          reject(error);
        }, 0);
      });
      return Promise.resolve({ downloadPromise });
    }
    return Promise.resolve(null);
  }
}

describe('startAutoUpdates', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('polls every 6 hours', () => {
    expect(UPDATE_CHECK_INTERVAL_MS).toBe(SIX_HOURS_MS);
  });

  it('downloads in the background, installs on quit and checks once at start', () => {
    const updater = new FakeUpdater();
    startAutoUpdates({ updater, enabled: true, log: () => undefined });

    expect(updater.autoDownload).toBe(true);
    expect(updater.autoInstallOnAppQuit).toBe(true);
    expect(updater.checks).toBe(1);
  });

  it('checks again every 6 hours and not before', () => {
    const updater = new FakeUpdater();
    startAutoUpdates({ updater, enabled: true, log: () => undefined });

    vi.advanceTimersByTime(SIX_HOURS_MS - 1);
    expect(updater.checks).toBe(1);

    vi.advanceTimersByTime(1);
    expect(updater.checks).toBe(2);

    vi.advanceTimersByTime(SIX_HOURS_MS);
    expect(updater.checks).toBe(3);
  });

  it('logs a failed check and keeps checking when the machine is offline', async () => {
    const updater = new FakeUpdater();
    updater.outcome = 'offline';
    const log = vi.fn();
    startAutoUpdates({ updater, enabled: true, log });
    await vi.advanceTimersByTimeAsync(SIX_HOURS_MS);

    expect(updater.checks).toBe(2);
    expect(log).toHaveBeenCalledWith('Update failed: net::ERR_INTERNET_DISCONNECTED');
  });

  // Vitest fails the run on an unhandled rejection, which is how this test
  // notices a dropped downloadPromise.
  it('logs a failed download of a found update and keeps checking', async () => {
    const updater = new FakeUpdater();
    updater.outcome = 'download-fails';
    const log = vi.fn();
    startAutoUpdates({ updater, enabled: true, log });
    await vi.advanceTimersByTimeAsync(SIX_HOURS_MS);

    expect(log).toHaveBeenCalledWith(
      'Update failed: Cannot download "http://127.0.0.1/Corner-Pup-Setup-0.2.0.exe", status 404: Not Found',
    );
    expect(updater.checks).toBe(2);
  });

  it('stops checking once stopped', () => {
    const updater = new FakeUpdater();
    const handle = startAutoUpdates({ updater, enabled: true, log: () => undefined });
    handle.stop();

    vi.advanceTimersByTime(SIX_HOURS_MS * 2);
    expect(updater.checks).toBe(1);
  });

  it('does nothing when updates are disabled, as in an unpackaged run', () => {
    const updater = new FakeUpdater();
    startAutoUpdates({ updater, enabled: false, log: () => undefined });

    vi.advanceTimersByTime(SIX_HOURS_MS * 2);
    expect(updater.checks).toBe(0);
    expect(updater.autoDownload).toBe(false);
    expect(updater.autoInstallOnAppQuit).toBe(false);
  });
});
