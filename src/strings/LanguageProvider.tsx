import { useLocales, type Locale } from 'expo-localization';
import React, { useLayoutEffect } from 'react';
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

export function LanguageProvider({ children }: React.PropsWithChildren) {
  const code = resolveLanguage('auto', useLocales());
  useLayoutEffect(() => {
    setLanguage(code);
  }, [code]);
  return children;
}
