import { getLocales } from 'expo-localization';
import { createInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';

import en from './locales/en.json';
import vi from './locales/vi.json';
import { DEFAULT_LANGUAGE, type Language, resolveLanguage } from './language';

export const resources = {
  vi: { translation: vi },
  en: { translation: en },
} as const;

function deviceLanguageCodes(): string[] {
  try {
    return getLocales().map((l) => l.languageCode ?? l.languageTag);
  } catch {
    return [];
  }
}

const i18next = createInstance();

export function initI18n(userChoice?: Language | null) {
  if (i18next.isInitialized) return i18next;
  // init đồng bộ vì resources đã đóng gói sẵn (initAsync: false).
  void i18next.use(initReactI18next).init({
    resources,
    lng: resolveLanguage(deviceLanguageCodes(), userChoice),
    fallbackLng: DEFAULT_LANGUAGE,
    interpolation: { escapeValue: false },
    returnNull: false,
    initAsync: false,
  });
  return i18next;
}

/** Ngôn ngữ suy ra từ thiết bị (lựa chọn "Theo máy"). */
export function deviceLanguage(): Language {
  return resolveLanguage(deviceLanguageCodes(), null);
}

export function changeLanguage(lang: Language) {
  return i18next.changeLanguage(lang);
}

export { i18next };
