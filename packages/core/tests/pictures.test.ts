import { describe, expect, it } from 'vitest';
import { createEmptyOwnPictures, resolveOwnPicture } from '../src/pictures.js';

describe('resolveOwnPicture', () => {
  it('returns the exact pose picture when present', () => {
    const pics = {
      idle: 'idle.png',
      happy: 'happy.png',
      eat: 'eat.png',
      play: 'play.png',
    };
    expect(resolveOwnPicture(pics, 'idle')).toBe('idle.png');
    expect(resolveOwnPicture(pics, 'happy')).toBe('happy.png');
    expect(resolveOwnPicture(pics, 'eat')).toBe('eat.png');
    expect(resolveOwnPicture(pics, 'play')).toBe('play.png');
  });

  it('falls back to idle when happy, eat, or play is missing', () => {
    const pics = {
      idle: 'idle.png',
      happy: 'happy.png',
    };
    expect(resolveOwnPicture(pics, 'happy')).toBe('happy.png');
    expect(resolveOwnPicture(pics, 'eat')).toBe('idle.png');
    expect(resolveOwnPicture(pics, 'play')).toBe('idle.png');
  });

  it('returns null (drawn pup) when both the pose and idle are missing', () => {
    const pics = {
      happy: 'happy.png',
    };
    expect(resolveOwnPicture(pics, 'idle')).toBeNull();
    expect(resolveOwnPicture(pics, 'eat')).toBeNull();
    expect(resolveOwnPicture(pics, 'play')).toBeNull();
    expect(resolveOwnPicture(pics, 'happy')).toBe('happy.png');
  });

  it('returns null when pictures are undefined or empty', () => {
    expect(resolveOwnPicture(undefined, 'idle')).toBeNull();
    expect(resolveOwnPicture(undefined, 'happy')).toBeNull();
    const empty = createEmptyOwnPictures();
    expect(resolveOwnPicture(empty.little_sister, 'idle')).toBeNull();
    expect(resolveOwnPicture(empty.big_sister, 'play')).toBeNull();
  });
});
