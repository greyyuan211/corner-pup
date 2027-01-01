import type { CornerPupBridge } from '../shared/ipc.js';

declare global {
  interface Window {
    cornerPup: CornerPupBridge;
  }
}

export {};
