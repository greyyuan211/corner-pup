export const UPDATE_CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;

/** The slice of electron-updater's UpdateCheckResult this module reads. */
export interface UpdateCheckLike {
  downloadPromise?: Promise<unknown> | null;
}

/** The slice of electron-updater's AppUpdater this module drives. */
export interface UpdaterLike {
  autoDownload: boolean;
  autoInstallOnAppQuit: boolean;
  on(event: 'error', listener: (error: Error) => void): unknown;
  checkForUpdates(): Promise<UpdateCheckLike | null | undefined>;
}

export interface AutoUpdateOptions {
  updater: UpdaterLike;
  /** False for unpackaged runs and smoke tests, where there is no release feed to read. */
  enabled: boolean;
  log?: (message: string) => void;
}

export interface AutoUpdateHandle {
  stop(): void;
}

const NOOP_HANDLE: AutoUpdateHandle = { stop: () => undefined };

/**
 * Checks the public GitHub release feed once now and then every six hours.
 * A found update downloads in the background and installs when the app quits.
 */
export function startAutoUpdates({
  updater,
  enabled,
  log = console.log,
}: AutoUpdateOptions): AutoUpdateHandle {
  if (!enabled) return NOOP_HANDLE;

  updater.autoDownload = true;
  updater.autoInstallOnAppQuit = true;

  // electron-updater emits 'error' as well as rejecting the check or the download.
  // An unhandled 'error' event on a Node emitter throws, so a listener must exist
  // to keep an offline machine or a repo without a release from crashing the main
  // process.
  updater.on('error', (error) => {
    log(`Update failed: ${error.message}`);
  });

  // With autoDownload on, a found update starts downloading inside the check and
  // the result carries that promise. It rejects on a failed download, so it is
  // awaited here or the rejection would be unhandled.
  const check = (): void => {
    updater
      .checkForUpdates()
      .then((result) => result?.downloadPromise)
      .catch(() => undefined);
  };

  check();
  const timer = setInterval(check, UPDATE_CHECK_INTERVAL_MS);

  return {
    stop: () => clearInterval(timer),
  };
}
