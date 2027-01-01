import { describe, expect, it } from 'vitest';
import { wrapText, wrapTextBalanced } from '../src/index.js';

// Stands in for a canvas: Latin characters are 7px wide, CJK characters 13px.
const fakeContext = {
  measureText(text: string) {
    let width = 0;
    for (const ch of text) width += /[\u2E80-\u9FFF\uFF00-\uFFEF\u3000-\u303F]/.test(ch) ? 13 : 7;
    return { width };
  },
} as unknown as CanvasRenderingContext2D;

describe('speech bubble text wrapping', () => {
  it('breaks English at spaces', () => {
    const lines = wrapText(fakeContext, 'Drink some water. I will wait.', 120);
    expect(lines).toEqual(['Drink some water.', 'I will wait.']);
  });

  it('breaks Chinese between characters without adding spaces', () => {
    const text = '刚才你的鼠标从我鼻子前面嗖地飞过去了。';
    const lines = wrapText(fakeContext, text, 130);
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.join('')).toBe(text);
    for (const line of lines) {
      expect(fakeContext.measureText(line).width).toBeLessThanOrEqual(130);
      expect(line).not.toContain(' ');
    }
  });

  it('never starts a line with closing punctuation', () => {
    const text = '你的眼睛看起来好累，我的也是。';
    for (let maxW = 30; maxW <= 200; maxW += 1) {
      for (const line of wrapText(fakeContext, text, maxW)) {
        expect(line).not.toMatch(/^[，。？、]/);
      }
    }
  });

  it('balances lines so no lone character is left on the last one', () => {
    const text = '就算是小公主狗狗，也需要美容觉。';
    const greedy = wrapText(fakeContext, text, 200);
    expect(greedy[greedy.length - 1]).toBe('觉。');
    const balanced = wrapTextBalanced(fakeContext, text, 200);
    expect(balanced.length).toBe(greedy.length);
    expect(balanced.join('')).toBe(text);
    const widths = balanced.map((line) => fakeContext.measureText(line).width);
    expect(Math.max(...widths) - Math.min(...widths)).toBeLessThanOrEqual(13 * 2);
  });

  it('leaves single-line text alone when balancing', () => {
    expect(wrapTextBalanced(fakeContext, '啵。', 200)).toEqual(['啵。']);
  });

  it('keeps the spaces written between Chinese and Latin text', () => {
    const text = '按 P 或点击球场继续';
    expect(wrapText(fakeContext, text, 500)).toEqual([text]);
  });
});
