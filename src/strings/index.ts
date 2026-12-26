import { useSyncExternalStore } from 'react';
import { ar } from '@/strings/ar';
import { zhHant } from '@/strings/zh-Hant';
import { hi } from '@/strings/hi';
import { pt } from '@/strings/pt';
import { fr } from '@/strings/fr';
import { es } from '@/strings/es';
import { vi } from '@/strings/vi';
import { en } from '@/strings/en';

// The texts of the app in the current language (specs/022-localization/contracts/texts.md).
export type Texts = typeof en;
// name: the language written in itself.
export type Language = { code: string; name: string; texts: Texts; direction?: 'ltr' | 'rtl' };

// Adding a language is one file with its texts and one entry here. UK English comes first: it is the fallback.
export const LANGUAGES: Language[] = [
  { code: 'en', name: 'English', texts: en },
  { code: 'vi', name: 'Tiếng Việt', texts: vi },
  { code: 'es', name: 'Español', texts: es },
  { code: 'fr', name: 'Français', texts: fr },
  { code: 'pt', name: 'Português (Brasil)', texts: pt },
  { code: 'hi', name: 'हिन्दी', texts: hi },
  { code: 'zh-Hant', name: '繁體中文', texts: zhHant },
  { code: 'ar', name: 'العربية', texts: ar, direction: 'rtl' },
];

// A text that is missing or empty shows in UK English (FR-007). The compiler finds these first.
export function withFallback<T extends object>(base: T, over: Partial<T> | undefined): T {
  const entries = Object.entries(base).map(([key, text]) => {
    const own = (over as Record<string, unknown> | undefined)?.[key];
    return [key, typeof text === 'object' && text !== null ? withFallback(text, own as object | undefined) : own || text];
  });
  return Object.fromEntries(entries) as T;
}

let current: Required<Omit<Language, 'name'>> = { code: 'en', texts: en, direction: 'ltr' };
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

// For code outside React. Call it when the text is needed: a kept result stays in the old language.
export const texts = (): Texts => current.texts;
const direction = () => current.direction;
export const useDirection = () => useSyncExternalStore(subscribe, direction);

// For components. Redraws the component when the language changes.
export const useTexts = (): Texts => useSyncExternalStore(subscribe, texts);

export function setLanguage(code: string): void {
  if (code === current.code) return;
  const found = LANGUAGES.find((l) => l.code === code);
  current = {
    code: found?.code ?? 'en',
    texts: found ? withFallback(en, found.texts) : en,
    direction: found?.direction ?? 'ltr',
  };
  listeners.forEach((listener) => listener());
}
