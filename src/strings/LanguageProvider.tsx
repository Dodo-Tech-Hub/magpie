import { useLocales, type Locale } from 'expo-localization';
import { useSavedChoice } from '@/store/useSavedChoice';
import React, { createContext, useContext, useLayoutEffect } from 'react';
import { LANGUAGES, setLanguage } from '@/strings';

type PhoneLocale = Pick<Locale, 'languageCode' | 'languageScriptCode' | 'languageRegionCode'>;

export function localeCode(locale: PhoneLocale) {
  const { languageCode, languageScriptCode, languageRegionCode } = locale;
  if (languageCode !== 'zh') return languageCode;
  const traditional = languageScriptCode === 'Hant' ||
    (!languageScriptCode && ['TW', 'HK', 'MO'].includes(languageRegionCode ?? ''));
  return traditional ? 'zh-Hant' : null;
}

export function resolveLanguage(choice: string, locales: PhoneLocale[]): string {
  const supported = (code: string | null) => LANGUAGES.some((language) => language.code === code);
  if (supported(choice)) return choice;
  return locales.map(localeCode).find(supported) ?? 'en';
}

function parseLanguage(value: string | null) {
  if (value === 'pending') return value;
  return LANGUAGES.find((language) => language.code === value)?.code ?? 'auto';
}

const LanguageContext = createContext<ReturnType<typeof useSavedChoice<string>> | null>(null);

export function useLanguage() {
  const value = useContext(LanguageContext);
  if (!value) throw new Error('useLanguage must be used inside LanguageProvider');
  return value;
}

export function LanguageProvider({ children }: React.PropsWithChildren) {
  const locales = useLocales();
  // Apply the saved language before the first screen mounts.
  const saved = useSavedChoice('languageChoice', parseLanguage, 'auto', (choice) => {
    setLanguage(resolveLanguage(choice, locales));
  });
  const code = resolveLanguage(saved.choice, locales);
  useLayoutEffect(() => {
    if (saved.loaded) setLanguage(code);
  }, [code, saved.loaded]);
  if (!saved.loaded) return null;
  return <LanguageContext.Provider value={saved}>{children}</LanguageContext.Provider>;
}
