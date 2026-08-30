// Platform language utility
// Centralized access to the user's chosen UI/translation language

const LANG_KEY = "tolk_ui_lang";

export type PlatformLang = "ru" | "en";

export const LANG_LABELS: Record<PlatformLang, string> = {
  ru: "Русский",
  en: "Английский",
};

export const LANG_NATIVE_NAMES: Record<PlatformLang, string> = {
  ru: "Russian",
  en: "Английский",
};

export function getPlatformLanguage(): PlatformLang {
  const stored = localStorage.getItem(LANG_KEY);
  if (stored === "en") return stored;
  return "ru";
}

export function setPlatformLanguage(lang: PlatformLang): void {
  localStorage.setItem(LANG_KEY, lang);
}

/** Returns the full English name for use in AI prompts (e.g. "Russian", "English") */
export function getTranslationLanguageName(): string {
  return LANG_NATIVE_NAMES[getPlatformLanguage()];
}
