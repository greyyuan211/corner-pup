import {
  createEmptyOwnPictures,
  resolveOwnPicture,
  type OwnPicturesBySister,
  type PicturePose,
  type PictureSister,
} from '@corner-pup/core';

export class OwnPictureCache {
  private pictures: OwnPicturesBySister = createEmptyOwnPictures();
  private readonly images = new Map<string, HTMLImageElement>();

  setPictures(next: OwnPicturesBySister): void {
    this.pictures = next;
    for (const sister of ['little_sister', 'big_sister'] as const) {
      for (const pose of ['idle', 'happy', 'eat', 'play'] as const) {
        const src = next[sister][pose];
        if (src && !this.images.has(src)) {
          const img = new Image();
          img.src = src;
          this.images.set(src, img);
        }
      }
    }
  }

  getImage(sister: PictureSister, pose: PicturePose): HTMLImageElement | null {
    const src = resolveOwnPicture(this.pictures[sister], pose);
    if (!src) return null;
    let img = this.images.get(src);
    if (!img) {
      img = new Image();
      img.src = src;
      this.images.set(src, img);
    }
    return img.complete && img.naturalWidth > 0 ? img : null;
  }
}
