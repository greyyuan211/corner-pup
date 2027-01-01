import { getUiStrings, LANGUAGE_HTML_TAGS, type Language, type UiStrings } from '@corner-pup/core';

function lookup(strings: UiStrings, path: string): string | null {
  let node: unknown = strings;
  for (const part of path.split('.')) {
    if (!node || typeof node !== 'object') return null;
    node = (node as Record<string, unknown>)[part];
  }
  return typeof node === 'string' ? node : null;
}

/**
 * Fills in the page's written text for a language. Elements name their text
 * with data-i18n (text), data-i18n-aria (aria-label) and data-i18n-placeholder,
 * each a dotted path into the UI strings, such as "settings.littleSister".
 * titlePath names the window title the same way.
 */
export function applyPageLanguage(language: Language, titlePath: string): UiStrings {
  const strings = getUiStrings(language);
  document.documentElement.lang = LANGUAGE_HTML_TAGS[language];
  document.title = lookup(strings, titlePath) ?? document.title;

  for (const el of document.querySelectorAll<HTMLElement>('[data-i18n]')) {
    const text = lookup(strings, el.dataset['i18n'] ?? '');
    if (text !== null && el.textContent !== text) el.textContent = text;
  }
  for (const el of document.querySelectorAll<HTMLElement>('[data-i18n-aria]')) {
    const text = lookup(strings, el.dataset['i18nAria'] ?? '');
    if (text !== null) el.setAttribute('aria-label', text);
  }
  for (const el of document.querySelectorAll<HTMLInputElement>('[data-i18n-placeholder]')) {
    const text = lookup(strings, el.dataset['i18nPlaceholder'] ?? '');
    if (text !== null) el.placeholder = text;
  }
  return strings;
}
