import { describe, expect, it } from 'vitest';
import {
  clampWindowToWorkArea,
  getBadmintonOverlayBounds,
  getCornerWindowBounds,
  nearestCornerForWindow,
  PET_WINDOW_HEIGHT,
  PET_WINDOW_WIDTH,
} from '../src/main/window-bounds.js';

const WORK_AREA = { x: 0, y: 0, width: 1920, height: 1032 };

describe('corner window bounds and drag clamping (BIB-6 spec)', () => {
  it('places the 260x300 window flush at the chosen bottom corner of the work area', () => {
    const right = getCornerWindowBounds(WORK_AREA, 'right');
    expect(right).toEqual({
      x: 1920 - PET_WINDOW_WIDTH,
      y: 1032 - PET_WINDOW_HEIGHT,
      width: 260,
      height: 300,
    });

    const left = getCornerWindowBounds(WORK_AREA, 'left');
    expect(left).toEqual({
      x: 0,
      y: 1032 - PET_WINDOW_HEIGHT,
      width: 260,
      height: 300,
    });
  });

  it('clamps dragged window coordinates inside the primary work area', () => {
    expect(clampWindowToWorkArea(-120, -40, WORK_AREA)).toEqual({ x: 0, y: 0 });
    expect(clampWindowToWorkArea(2500, 1500, WORK_AREA)).toEqual({
      x: 1920 - 260,
      y: 1032 - 300,
    });
  });

  it('picks the nearest bottom corner based on pup horizontal position', () => {
    expect(nearestCornerForWindow(100, 64, WORK_AREA)).toBe('left');
    expect(nearestCornerForWindow(1200, 196, WORK_AREA)).toBe('right');
  });

  it('places the badminton overlay across the bottom 45% of the pet display work area', () => {
    const primary = getBadmintonOverlayBounds(WORK_AREA);
    expect(primary).toEqual({
      x: 0,
      y: 1032 - Math.round(1032 * 0.45),
      width: 1920,
      height: Math.round(1032 * 0.45),
    });

    const secondaryWorkArea = { x: 1920, y: 40, width: 1440, height: 860 };
    const secondary = getBadmintonOverlayBounds(secondaryWorkArea);
    expect(secondary).toEqual({
      x: 1920,
      y: 40 + 860 - Math.round(860 * 0.45),
      width: 1440,
      height: Math.round(860 * 0.45),
    });
  });
});
