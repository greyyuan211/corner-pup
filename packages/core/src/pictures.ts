import type {
  OwnPicturesBySister,
  PicturePose,
  PictureSister,
  SisterOwnPictures,
} from './types.js';

export const PICTURE_POSES: readonly PicturePose[] = ['idle', 'happy', 'eat', 'play'];

export const PICTURE_SISTERS: readonly PictureSister[] = ['little_sister', 'big_sister'];

export const MAX_OWN_PICTURE_BYTES = 10 * 1024 * 1024;

export const MAX_OWN_PICTURE_DIMENSION = 512;

export const ACCEPTED_PICTURE_EXTENSIONS = [
  '.png',
  '.webp',
  '.jpg',
  '.jpeg',
  '.gif',
] as const;

export function createEmptyOwnPictures(): OwnPicturesBySister {
  return {
    little_sister: {},
    big_sister: {},
  };
}

/**
 * Resolves the picture path/URL for a sister's pose.
 * Missing poses fall back to `idle`; missing `idle` returns `null` (use the drawn pup).
 */
export function resolveOwnPicture(
  pictures: SisterOwnPictures | undefined,
  pose: PicturePose,
): string | null {
  if (!pictures) {
    return null;
  }
  const direct = pictures[pose];
  if (typeof direct === 'string' && direct.length > 0) {
    return direct;
  }
  if (pose !== 'idle') {
    const idle = pictures.idle;
    if (typeof idle === 'string' && idle.length > 0) {
      return idle;
    }
  }
  return null;
}
