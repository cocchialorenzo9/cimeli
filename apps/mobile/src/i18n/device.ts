import { getLocales } from 'expo-localization';

/** Language code of the phone's first preferred language ("it", "en", ...). */
export const deviceLanguageCode = (): string | null => getLocales()[0]?.languageCode ?? null;
