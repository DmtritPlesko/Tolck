// Display names for language codes used across the platform.
// Falls back to the raw code (uppercased) when unknown.
import type { PlatformLang } from "./platformLanguage";

type Names = { ru: string; en: string };

const MAP: Record<string, Names> = {
  en: { ru: "Английский", en: "English" },
  eng: { ru: "Английский", en: "English" },
  ru: { ru: "Русский", en: "Russian" },
  rus: { ru: "Русский", en: "Russian" },
  fr: { ru: "Французский", en: "French" },
  fra: { ru: "Французский", en: "French" },
  fre: { ru: "Французский", en: "French" },
  de: { ru: "Немецкий", en: "German" },
  deu: { ru: "Немецкий", en: "German" },
  ger: { ru: "Немецкий", en: "German" },
  es: { ru: "Испанский", en: "Spanish" },
  spa: { ru: "Испанский", en: "Spanish" },
  it: { ru: "Итальянский", en: "Italian" },
  ita: { ru: "Итальянский", en: "Italian" },
  pt: { ru: "Португальский", en: "Portuguese" },
  por: { ru: "Португальский", en: "Portuguese" },
  zh: { ru: "Китайский", en: "Chinese" },
  zho: { ru: "Китайский", en: "Chinese" },
  chi: { ru: "Китайский", en: "Chinese" },
  ja: { ru: "Японский", en: "Japanese" },
  jpn: { ru: "Японский", en: "Japanese" },
  ko: { ru: "Корейский", en: "Korean" },
  kor: { ru: "Корейский", en: "Korean" },
  ar: { ru: "Арабский", en: "Arabic" },
  ara: { ru: "Арабский", en: "Arabic" },
  tr: { ru: "Турецкий", en: "Turkish" },
  tur: { ru: "Турецкий", en: "Turkish" },
  pl: { ru: "Польский", en: "Polish" },
  pol: { ru: "Польский", en: "Polish" },
  uk: { ru: "Украинский", en: "Ukrainian" },
  ukr: { ru: "Украинский", en: "Ukrainian" },
  fi: { ru: "Финский", en: "Finnish" },
  fin: { ru: "Финский", en: "Finnish" },
  sv: { ru: "Шведский", en: "Swedish" },
  swe: { ru: "Шведский", en: "Swedish" },
  no: { ru: "Норвежский", en: "Norwegian" },
  nor: { ru: "Норвежский", en: "Norwegian" },
  nl: { ru: "Нидерландский", en: "Dutch" },
  nld: { ru: "Нидерландский", en: "Dutch" },
  dut: { ru: "Нидерландский", en: "Dutch" },
  he: { ru: "Иврит", en: "Hebrew" },
  heb: { ru: "Иврит", en: "Hebrew" },
  hi: { ru: "Хинди", en: "Hindi" },
  hin: { ru: "Хинди", en: "Hindi" },
  tt: { ru: "Татарский", en: "Tatar" },
  tat: { ru: "Татарский", en: "Tatar" },
  ba: { ru: "Башкирский", en: "Bashkir" },
  bak: { ru: "Башкирский", en: "Bashkir" },
  crh: { ru: "Крымскотатарский", en: "Crimean Tatar" },
  kk: { ru: "Казахский", en: "Kazakh" },
  kaz: { ru: "Казахский", en: "Kazakh" },
  ky: { ru: "Кыргызский", en: "Kyrgyz" },
  kir: { ru: "Кыргызский", en: "Kyrgyz" },
  uz: { ru: "Узбекский", en: "Uzbek" },
  uzb: { ru: "Узбекский", en: "Uzbek" },
  az: { ru: "Азербайджанский", en: "Azerbaijani" },
  aze: { ru: "Азербайджанский", en: "Azerbaijani" },
  hy: { ru: "Армянский", en: "Armenian" },
  hye: { ru: "Армянский", en: "Armenian" },
  arm: { ru: "Армянский", en: "Armenian" },
  ka: { ru: "Грузинский", en: "Georgian" },
  kat: { ru: "Грузинский", en: "Georgian" },
  geo: { ru: "Грузинский", en: "Georgian" },
  // Languages of Russia and neighbouring regions
  che: { ru: "Чеченский", en: "Chechen" },
  chv: { ru: "Чувашский", en: "Chuvash" },
  sah: { ru: "Якутский", en: "Yakut" },
  tyv: { ru: "Тувинский", en: "Tuvan" },
  udm: { ru: "Удмуртский", en: "Udmurt" },
  kpv: { ru: "Коми", en: "Komi" },
  mhr: { ru: "Марийский", en: "Meadow Mari" },
  oss: { ru: "Осетинский", en: "Ossetian" },
  kbd: { ru: "Кабардинский", en: "Kabardian" },
  krc: { ru: "Карачаево-балкарский", en: "Karachay-Balkar" },
  xal: { ru: "Калмыцкий", en: "Kalmyk" },
  ava: { ru: "Аварский", en: "Avar" },
  bua: { ru: "Бурятский", en: "Buryat" },
  myv: { ru: "Эрзянский", en: "Erzya" },
  mdf: { ru: "Мокшанский", en: "Moksha" },
  kum: { ru: "Кумыкский", en: "Kumyk" },
  lez: { ru: "Лезгинский", en: "Lezgian" },
  dar: { ru: "Даргинский", en: "Dargwa" },
  lbe: { ru: "Лакский", en: "Lak" },
  ady: { ru: "Адыгейский", en: "Adyghe" },
  abk: { ru: "Абхазский", en: "Abkhaz" },
  inh: { ru: "Ингушский", en: "Ingush" },
  alt: { ru: "Алтайский", en: "Altai" },
  kjh: { ru: "Хакасский", en: "Khakas" },
  krl: { ru: "Карельский", en: "Karelian" },
  vep: { ru: "Вепсский", en: "Veps" },
  koi: { ru: "Коми-пермяцкий", en: "Komi-Permyak" },
  el: { ru: "Греческий", en: "Greek" },
  cs: { ru: "Чешский", en: "Czech" },
  ro: { ru: "Румынский", en: "Romanian" },
  sk: { ru: "Словацкий", en: "Slovak" },
  sr: { ru: "Сербский", en: "Serbian" },
  hr: { ru: "Хорватский", en: "Croatian" },
  bg: { ru: "Болгарский", en: "Bulgarian" },
  hu: { ru: "Венгерский", en: "Hungarian" },
  id: { ru: "Индонезийский", en: "Indonesian" },
  ms: { ru: "Малайский", en: "Malay" },
  vi: { ru: "Вьетнамский", en: "Vietnamese" },
  th: { ru: "Тайский", en: "Thai" },
  fa: { ru: "Персидский", en: "Persian" },
  ur: { ru: "Урду", en: "Urdu" },
  bn: { ru: "Бенгальский", en: "Bengali" },
  ta: { ru: "Тамильский", en: "Tamil" },
  te: { ru: "Телугу", en: "Telugu" },
  be: { ru: "Белорусский", en: "Belarusian" },
  lv: { ru: "Латышский", en: "Latvian" },
  lt: { ru: "Литовский", en: "Lithuanian" },
  et: { ru: "Эстонский", en: "Estonian" },
  da: { ru: "Датский", en: "Danish" },
  dan: { ru: "Датский", en: "Danish" },
  is: { ru: "Исландский", en: "Icelandic" },
  ga: { ru: "Ирландский", en: "Irish" },
  cy: { ru: "Уэльский", en: "Welsh" },
  eu: { ru: "Басконский", en: "Basque" },
  ca: { ru: "Каталанский", en: "Catalan" },
  sw: { ru: "Суахили", en: "Swahili" },
  mn: { ru: "Монгольский", en: "Mongolian" },
  mon: { ru: "Монгольский", en: "Mongolian" },
  tg: { ru: "Таджикский", en: "Tajik" },
  tk: { ru: "Туркменский", en: "Turkmen" },
};


// ---- Code normalization -------------------------------------------------
// The DB stores a mix of ISO 639-1 (tt, en) and ISO 639-2/3 (tat, eng, cmn)
// codes. To avoid duplicate language entries we canonicalize every code to a
// single preferred code (the shortest one available for that language).
const EXTRA_ALIASES: Record<string, string> = {
  cmn: "zh",
  yue: "zh",
  nob: "no",
  nno: "no",
  ell: "el",
  gre: "el",
  ces: "cs",
  cze: "cs",
  ron: "ro",
  rum: "ro",
  slk: "sk",
  slo: "sk",
  srp: "sr",
  hrv: "hr",
  bul: "bg",
  hun: "hu",
  ind: "id",
  msa: "ms",
  vie: "vi",
  tha: "th",
  fas: "fa",
  per: "fa",
  urd: "ur",
  ben: "bn",
  tam: "ta",
  tel: "te",
  bel: "be",
  lav: "lv",
  lit: "lt",
  est: "et",
  hat: "ht",
  kal: "kl",
};

const CANONICAL: Record<string, string> = (() => {
  const byName: Record<string, string> = {};
  for (const [code, names] of Object.entries(MAP)) {
    const key = names.en.toLowerCase();
    const current = byName[key];
    if (!current || code.length < current.length) byName[key] = code;
  }
  const out: Record<string, string> = {};
  for (const [code, names] of Object.entries(MAP)) {
    out[code] = byName[names.en.toLowerCase()];
  }
  for (const [alias, target] of Object.entries(EXTRA_ALIASES)) {
    out[alias] = out[target] ?? target;
  }
  return out;
})();

/** Canonical (preferred) code for a language, e.g. "tat" -> "tt", "cmn" -> "zh". */
export function getCanonicalLanguageCode(code: string | null | undefined): string {
  const key = (code || "").toLowerCase().trim();
  if (!key) return "";
  return CANONICAL[key] ?? key;
}

/** All known codes that refer to the same language as `code` (including itself). */
export function getLanguageCodeAliases(code: string | null | undefined): string[] {
  const canonical = getCanonicalLanguageCode(code);
  if (!canonical) return [];
  const set = new Set<string>([canonical]);
  const key = (code || "").toLowerCase().trim();
  if (key) set.add(key);
  for (const [c, canon] of Object.entries(CANONICAL)) {
    if (canon === canonical) set.add(c);
  }
  return Array.from(set);
}




export function getLanguageDisplayName(code: string, lang: PlatformLang): string {
  if (!code) return "";
  const key = code.toLowerCase().trim();
  const entry = MAP[key] ?? MAP[getCanonicalLanguageCode(key)];
  if (entry) return entry[lang];
  // If it's already a human-readable name (contains a space or non-latin), return as-is
  if (/[^a-z]/i.test(code) || code.length > 4) return code;
  return code.toUpperCase();
}


export function getLanguageEnglishName(code: string): string {
  return getLanguageDisplayName(code, "en");
}

// Reverse lookup: from a name (in any supported language or English) to canonical code
const NAME_TO_CODE: Record<string, string> = (() => {
  const out: Record<string, string> = {};
  for (const [code, names] of Object.entries(MAP)) {
    out[names.ru.toLowerCase()] = code;
    out[names.en.toLowerCase()] = code;
  }
  // Common English aliases not in MAP
  const aliases: Record<string, string> = {
    english: "en",
    russian: "ru",
    french: "fr",
    german: "de",
    spanish: "es",
    italian: "it",
    portuguese: "pt",
    chinese: "zh",
    japanese: "ja",
    korean: "ko",
    arabic: "ar",
    turkish: "tr",
    polish: "pl",
    ukrainian: "uk",
    finnish: "fi",
    swedish: "sv",
    norwegian: "no",
    dutch: "nl",
    hebrew: "he",
    hindi: "hi",
  };
  for (const [k, v] of Object.entries(aliases)) out[k] = v;
  return out;
})();

/**
 * Resolve a localized language label given a code and/or stored name.
 * Prefers the code; if missing/unknown, tries to map the name to a code.
 * Falls back to the original name or code.
 */
export function resolveLanguageLabel(
  code: string | null | undefined,
  name: string | null | undefined,
  lang: PlatformLang,
): string {
  const codeKey = (code || "").toLowerCase().trim();
  const canonical = getCanonicalLanguageCode(codeKey);
  const byCode = MAP[codeKey] ?? MAP[canonical];
  if (byCode) return byCode[lang];

  const rawName = (name || "").trim();
  if (rawName) {
    const candidates = [
      rawName.toLowerCase(),
      // "Tatar (Татар теле)" / "Arabic (Modern Standard)" -> "tatar" / "arabic"
      rawName.replace(/\s*\([^)]*\)\s*/g, " ").trim().toLowerCase(),
      // "Mandarin Chinese" -> last word
      rawName.split(/\s+/).slice(-1)[0].toLowerCase(),
    ];
    for (const c of candidates) {
      const mapped = c && NAME_TO_CODE[c];
      if (mapped && MAP[mapped]) return MAP[mapped][lang];
    }
    // Native name inside parentheses is better than nothing, but prefer the
    // cleaned-up English/Russian part of the stored name.
    const cleaned = rawName.replace(/\s*\([^)]*\)\s*/g, " ").trim();
    return cleaned || rawName;
  }
  return code ? getLanguageDisplayName(code, lang) : "";
}


