import { describe, expect, it } from 'vitest';
import {
  getUiStrings,
  hydratePersistedState,
  isLanguage,
  joinWords,
  LANGUAGE_IDS,
  languageFromLocale,
  UI_STRINGS,
} from '../src/index.js';

const NOW = Date.UTC(2026, 11, 31, 18, 0, 0);

function shapeOf(value: unknown): unknown {
  if (typeof value === 'function') return 'function';
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, v]) => [k, shapeOf(v)]),
    );
  }
  return typeof value;
}

function collectStrings(value: unknown, out: string[] = []): string[] {
  if (typeof value === 'string') out.push(value);
  else if (value && typeof value === 'object') {
    for (const v of Object.values(value as Record<string, unknown>)) collectStrings(v, out);
  }
  return out;
}

describe('language setting and UI strings', () => {
  it('offers English and Chinese', () => {
    expect(LANGUAGE_IDS).toEqual(['en', 'zh']);
    expect(isLanguage('zh')).toBe(true);
    expect(isLanguage('fr')).toBe(false);
    expect(isLanguage(undefined)).toBe(false);
  });

  it('picks Chinese only for Chinese system locales', () => {
    expect(languageFromLocale('zh-CN')).toBe('zh');
    expect(languageFromLocale('zh-Hans-CN')).toBe('zh');
    expect(languageFromLocale('zh')).toBe('zh');
    expect(languageFromLocale('en-US')).toBe('en');
    expect(languageFromLocale('fr-FR')).toBe('en');
    expect(languageFromLocale('')).toBe('en');
    expect(languageFromLocale(undefined)).toBe('en');
  });

  it('translates every string Chinese needs, with no English left behind', () => {
    expect(shapeOf(UI_STRINGS.zh)).toEqual(shapeOf(UI_STRINGS.en));
    for (const text of collectStrings(UI_STRINGS.zh)) {
      expect(text.trim().length).toBeGreaterThan(0);
    }
    const zh = getUiStrings('zh');
    expect(zh.settings.language).toBe('语言');
    expect(zh.tray.quit).toBe('退出');
    expect(zh.badminton.paused).toBe('已暂停');
  });

  it('builds sentences around names in each language', () => {
    const en = getUiStrings('en');
    const zh = getUiStrings('zh');
    expect(en.tray.hide('Pip')).toBe('Hide Pip');
    expect(zh.tray.hide('Pip')).toBe('隐藏 Pip');
    expect(zh.tray.hide('小豆')).toBe('隐藏小豆');
    expect(en.badminton.scores('Taro')).toBe('Taro scores');
    expect(zh.badminton.scores('Taro')).toBe('Taro 得分');
    expect(zh.badminton.scores('胡椒')).toBe('胡椒得分');
    expect(en.badminton.matchWon('Pip', 7, 3)).toBe('Pip wins 7 to 3');
    expect(zh.badminton.matchWon('Pip', 7, 3)).toBe('Pip 以 7 比 3 获胜');
    expect(en.badminton.wins(1)).toBe('1 win');
    expect(en.badminton.wins(2)).toBe('2 wins');
    expect(zh.badminton.wins(2)).toBe('赢了 2 场');
    expect(en.badminton.hudComputer('hard')).toBe('Hard computer');
    expect(zh.badminton.hudComputer('hard')).toBe('电脑 · 困难');
  });

  it('spaces words only where the join is not between two Chinese characters', () => {
    expect(joinWords('显示', 'Pip')).toBe('显示 Pip');
    expect(joinWords('显示', '小豆')).toBe('显示小豆');
    expect(joinWords('Pip', '得分')).toBe('Pip 得分');
    expect(joinWords('', 'Pip')).toBe('Pip');
  });

  it('keeps a saved language and otherwise uses the given first-launch default', () => {
    expect(hydratePersistedState(null, NOW).settings.language).toBe('en');
    expect(hydratePersistedState(null, NOW, 'zh').settings.language).toBe('zh');
    expect(
      hydratePersistedState({ settings: { language: 'zh' } }, NOW, 'en').settings.language,
    ).toBe('zh');
    expect(
      hydratePersistedState({ settings: { language: 'en' } }, NOW, 'zh').settings.language,
    ).toBe('en');
    expect(
      hydratePersistedState({ settings: { language: 'klingon' } }, NOW, 'zh').settings.language,
    ).toBe('zh');
    expect(hydratePersistedState({ settings: {} }, NOW).settings.language).toBe('en');
  });
});
