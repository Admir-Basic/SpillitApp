import { getLocales } from 'expo-localization';
import { createInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';

import bs from './bs.json';
import en from './en.json';

/** For now only English and Bosnian (German comes later). */
export const resources = {
  en: { translation: en },
  bs: { translation: bs },
} as const;

export type Language = keyof typeof resources;
export const supportedLanguages = Object.keys(resources) as Language[];
export const fallbackLanguage: Language = 'en';

/** hr / sr / sh / cnr speakers get the Bosnian translation (PLAN.md §4). */
const languageAliases: Record<string, Language> = {
  hr: 'bs',
  sr: 'bs',
  sh: 'bs',
  cnr: 'bs',
};

function isLanguage(code: string): code is Language {
  return (supportedLanguages as string[]).includes(code);
}

export function detectDeviceLanguage(): Language {
  for (const locale of getLocales()) {
    const code = locale.languageCode?.toLowerCase();
    if (!code) continue;
    if (isLanguage(code)) return code;
    const alias = languageAliases[code];
    if (alias) return alias;
  }
  return fallbackLanguage;
}

const i18n = createInstance();

// Persisted language override (Settings, PLAN.md §4.11) is applied in features/session/auth.ts on launch.
void i18n.use(initReactI18next).init({
  resources,
  lng: detectDeviceLanguage(),
  fallbackLng: fallbackLanguage,
  supportedLngs: supportedLanguages,
  interpolation: { escapeValue: false },
  initAsync: false,
});

export default i18n;
