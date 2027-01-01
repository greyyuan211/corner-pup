import type { Corner } from '@corner-pup/core';

export const PET_WINDOW_WIDTH = 260;
export const PET_WINDOW_HEIGHT = 300;
export const PET_FLOOR_Y = 286;
export const BADMINTON_HEIGHT_RATIO = 0.45;

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function getBadmintonOverlayBounds(workArea: Rect): Rect {
  const height = Math.max(1, Math.round(workArea.height * BADMINTON_HEIGHT_RATIO));
  const y = Math.round(workArea.y + workArea.height - height);
  return {
    x: Math.round(workArea.x),
    y,
    width: Math.max(1, Math.round(workArea.width)),
    height,
  };
}

export function getPupLocalX(corner: Corner): number {
  return corner === 'left' ? 64 : PET_WINDOW_WIDTH - 64;
}

export function getFloorWindowY(workArea: Rect): number {
  return Math.round(workArea.y + workArea.height - PET_WINDOW_HEIGHT);
}

export function getCornerWindowBounds(workArea: Rect, corner: Corner): Rect {
  const x =
    corner === 'left'
      ? Math.round(workArea.x)
      : Math.round(workArea.x + workArea.width - PET_WINDOW_WIDTH);
  const y = getFloorWindowY(workArea);
  return {
    x,
    y,
    width: PET_WINDOW_WIDTH,
    height: PET_WINDOW_HEIGHT,
  };
}

export function clampWindowToWorkArea(
  x: number,
  y: number,
  workArea: Rect,
): { x: number; y: number } {
  const minX = workArea.x;
  const maxX = Math.max(minX, workArea.x + workArea.width - PET_WINDOW_WIDTH);
  const minY = workArea.y;
  const maxY = Math.max(minY, workArea.y + workArea.height - PET_WINDOW_HEIGHT);
  return {
    x: Math.round(Math.max(minX, Math.min(maxX, x))),
    y: Math.round(Math.max(minY, Math.min(maxY, y))),
  };
}

export function nearestCornerForWindow(
  winX: number,
  pupLocalX: number,
  workArea: Rect,
): Corner {
  const pupScreenX = winX + pupLocalX;
  const midpoint = workArea.x + workArea.width / 2;
  return pupScreenX < midpoint ? 'left' : 'right';
}
