import fs from 'node:fs/promises';
import path from 'node:path';
import { nativeImage } from 'electron';
import {
  ACCEPTED_PICTURE_EXTENSIONS,
  createEmptyOwnPictures,
  MAX_OWN_PICTURE_BYTES,
  MAX_OWN_PICTURE_DIMENSION,
  PICTURE_POSES,
  PICTURE_SISTERS,
  type OwnPicturesBySister,
  type PicturePose,
  type PictureSister,
} from '@corner-pup/core';

export type PickOwnPictureResult =
  | { ok: true; canceled?: false; pictures: OwnPicturesBySister }
  | { ok: true; canceled: true; pictures: OwnPicturesBySister }
  | { ok: false; error: string; pictures: OwnPicturesBySister };

function getPictureFilePath(
  userDataPath: string,
  sister: PictureSister,
  pose: PicturePose,
): string {
  return path.join(userDataPath, 'own-pictures', sister, `${pose}.png`);
}

export async function loadOwnPictures(userDataPath: string): Promise<OwnPicturesBySister> {
  const result = createEmptyOwnPictures();
  for (const sister of PICTURE_SISTERS) {
    for (const pose of PICTURE_POSES) {
      const filePath = getPictureFilePath(userDataPath, sister, pose);
      try {
        const buf = await fs.readFile(filePath);
        if (buf.length > 0) {
          result[sister][pose] = `data:image/png;base64,${buf.toString('base64')}`;
        }
      } catch {
        // Missing slot is expected.
      }
    }
  }
  return result;
}

export async function saveOwnPictureFromFile(
  userDataPath: string,
  sister: PictureSister,
  pose: PicturePose,
  sourcePath: string,
): Promise<{ ok: true; pictures: OwnPicturesBySister } | { ok: false; error: string }> {
  const ext = path.extname(sourcePath).toLowerCase();
  if (!ACCEPTED_PICTURE_EXTENSIONS.includes(ext as (typeof ACCEPTED_PICTURE_EXTENSIONS)[number])) {
    return { ok: false, error: 'Please choose a PNG, WebP, JPEG, or GIF file.' };
  }

  const stat = await fs.stat(sourcePath);
  if (stat.size > MAX_OWN_PICTURE_BYTES) {
    return { ok: false, error: 'Picture must be 10 MB or smaller.' };
  }

  const image = nativeImage.createFromPath(sourcePath);
  if (image.isEmpty()) {
    return { ok: false, error: 'Could not read that picture file.' };
  }

  const { width, height } = image.getSize();
  let outputImage = image;
  if (width > MAX_OWN_PICTURE_DIMENSION || height > MAX_OWN_PICTURE_DIMENSION) {
    const scale = MAX_OWN_PICTURE_DIMENSION / Math.max(width, height);
    outputImage = image.resize({
      width: Math.max(1, Math.round(width * scale)),
      height: Math.max(1, Math.round(height * scale)),
      quality: 'better',
    });
  }

  const destPath = getPictureFilePath(userDataPath, sister, pose);
  await fs.mkdir(path.dirname(destPath), { recursive: true });
  await fs.writeFile(destPath, outputImage.toPNG());

  return { ok: true, pictures: await loadOwnPictures(userDataPath) };
}

export async function removeOwnPicture(
  userDataPath: string,
  sister: PictureSister,
  pose: PicturePose,
): Promise<OwnPicturesBySister> {
  const destPath = getPictureFilePath(userDataPath, sister, pose);
  await fs.rm(destPath, { force: true });
  return loadOwnPictures(userDataPath);
}

export async function clearSisterOwnPictures(
  userDataPath: string,
  sister: PictureSister,
): Promise<OwnPicturesBySister> {
  const sisterDir = path.join(userDataPath, 'own-pictures', sister);
  await fs.rm(sisterDir, { recursive: true, force: true });
  return loadOwnPictures(userDataPath);
}
