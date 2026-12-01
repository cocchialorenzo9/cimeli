import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import type { Db } from '../db/types';
import { getMeta, setMeta } from '../db/meta';
import { en } from './en';
import { it } from './it';

export const UI_LANGUAGES = ['en', 'it'] as const;
export type UiLanguage = (typeof UI_LANGUAGES)[number];
/** What the user picked in Settings: follow the phone, or force one language. */
export type LanguagePreference = 'system' | UiLanguage;

export const LANGUAGE_META_KEY = 'uiLanguage';

/** Phone language code ("it", "it-IT" -> "it") to a supported UI language; anything else is English. */
export function resolveLanguage(preference: LanguagePreference, deviceCode: string | null | undefined): UiLanguage {
  if (preference !== 'system') return preference;
  const code = (deviceCode ?? '').toLowerCase().split(/[-_]/)[0];
  return (UI_LANGUAGES as readonly string[]).includes(code) ? (code as UiLanguage) : 'en';
}

export async function getLanguagePreference(db: Db): Promise<LanguagePreference> {
  const v = await getMeta(db, LANGUAGE_META_KEY);
  return v === 'en' || v === 'it' ? v : 'system';
}

/** Saves the choice and switches the UI immediately. */
export async function setLanguagePreference(db: Db, preference: LanguagePreference, deviceCode: string | null): Promise<void> {
  await setMeta(db, LANGUAGE_META_KEY, preference);
  await i18next.changeLanguage(resolveLanguage(preference, deviceCode));
}

/** Startup: apply the saved choice (or the phone's language) before the first screen renders. */
export async function applyLanguagePreference(db: Db, deviceCode: string | null): Promise<void> {
  await i18next.changeLanguage(resolveLanguage(await getLanguagePreference(db), deviceCode));
}

i18next.use(initReactI18next).init({
  resources: { en: { translation: en }, it: { translation: it } },
  lng: 'en',
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
  initAsync: false,
});

export default i18next;
