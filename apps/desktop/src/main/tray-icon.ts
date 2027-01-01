import { nativeImage, type NativeImage } from 'electron';

/**
 * Tiny 16x16 blush-pink circle fallback icon used briefly at startup until
 * the pet renderer sends the Canvas 2D head icon matching the active design.
 */
export function createFallbackTrayIcon(): NativeImage {
  const size = 16;
  const buf = Buffer.alloc(size * size * 4);
  const cx = 7.5;
  const cy = 8;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.hypot(dx, dy);
      const offset = (y * size + x) * 4;
      if (dist <= 6.2) {
        // BGRA byte order on Electron nativeImage.createFromBitmap
        buf[offset] = 0xde; // B
        buf[offset + 1] = 0xd7; // G
        buf[offset + 2] = 0xf8; // R
        buf[offset + 3] = 0xff; // A
      }
    }
  }
  return nativeImage.createFromBitmap(buf, { width: size, height: size });
}

export function trayIconFromDataUrl(dataUrl: string): NativeImage | null {
  if (!dataUrl.startsWith('data:image/png;base64,')) return null;
  const img = nativeImage.createFromDataURL(dataUrl);
  return img.isEmpty() ? null : img;
}
