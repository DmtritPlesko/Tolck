// Map language codes to flag images.
// Rule: if a language has its own national/ethnic flag (e.g., Crimean Tatar),
// or belongs to a republic/region (e.g., Tatar -> Tatarstan), use that flag.
// Otherwise map to the ISO-3166-1 alpha-2 country code via flagcdn.com.

// Direct flag URLs for languages whose flag is NOT a sovereign country flag
// (national/ethnic flags, republic/region flags). Sourced from Wikimedia Commons.
// Self-hosted to avoid hotlink restrictions/CORS from external CDNs.
const LANG_TO_FLAG_URL: Record<string, string> = {
  // Crimean Tatar — national flag of the Crimean Tatar people
  crh: "/flags/crh.svg",
  // Tatar — Republic of Tatarstan
  tt: "/flags/tt.svg",
  tat: "/flags/tt.svg",
  // Bashkir — Republic of Bashkortostan
  ba: "/flags/ba.svg",
  bak: "/flags/ba.svg",
  // Chechen — Chechen Republic
  che: "/flags/che.svg",
  // Chuvash — Chuvash Republic
  chv: "/flags/chv.svg",
  // Kabardian — Kabardino-Balkaria
  kbd: "/flags/kbd.svg",
  // Komi — Komi Republic
  kpv: "/flags/kpv.svg",
  // Karachay-Balkar — Karachay-Cherkessia
  krc: "/flags/krc.svg",
  // Meadow Mari — Mari El
  mhr: "/flags/mhr.svg",
  // Ossetian — North Ossetia
  oss: "/flags/oss.svg",
  // Yakut / Sakha — Sakha Republic
  sah: "/flags/sah.svg",
  // Tuvan — Tuva Republic
  tyv: "/flags/tyv.svg",
  // Udmurt — Udmurt Republic
  udm: "/flags/udm.svg",
  // Kalmyk — Kalmykia
  xal: "/flags/xal.svg",
  // Avar — Republic of Dagestan
  ava: "/flags/ava.svg",
  // Buryat — Republic of Buryatia
  bua: "/flags/bua.svg",
};

const LANG_TO_COUNTRY: Record<string, string> = {
  en: "gb", eng: "gb",
  ru: "ru", rus: "ru",
  fr: "fr", fra: "fr", fre: "fr",
  de: "de", deu: "de", ger: "de",
  es: "es", spa: "es",
  it: "it", ita: "it",
  pt: "pt", por: "pt",
  zh: "cn", zho: "cn", chi: "cn",
  ja: "jp", jpn: "jp",
  ko: "kr", kor: "kr",
  ar: "sa", ara: "sa",
  tr: "tr", tur: "tr",
  pl: "pl", pol: "pl",
  uk: "ua", ukr: "ua",
  fi: "fi", fin: "fi",
  sv: "se", swe: "se",
  no: "no", nor: "no",
  nl: "nl", nld: "nl", dut: "nl",
  he: "il", heb: "il",
  hi: "in", hin: "in",
  kk: "kz", kaz: "kz",
  ky: "kg", kir: "kg",
  uz: "uz", uzb: "uz",
  az: "az", aze: "az",
  hy: "am", hye: "am", arm: "am",
  ka: "ge", kat: "ge", geo: "ge",
};


/** Get the ISO-3166-1 alpha-2 country code (lowercase) for a language code. */
export function getCountryCodeForLanguage(code: string | null | undefined): string | null {
  const key = (code || "").toLowerCase().trim();
  return LANG_TO_COUNTRY[key] || null;
}

/**
 * Get a flag image URL for a language code.
 * Prefers a language-specific flag (national/regional) over a country flag.
 * Returns null when no mapping exists.
 */
export function getLanguageFlagUrl(code: string | null | undefined): string | null {
  const key = (code || "").toLowerCase().trim();
  if (LANG_TO_FLAG_URL[key]) return LANG_TO_FLAG_URL[key];
  const cc = LANG_TO_COUNTRY[key];
  if (cc) return `https://flagcdn.com/${cc}.svg`;
  return null;
}

/** @deprecated Emoji flags don't render on Windows. Use getLanguageFlagUrl instead. */
export function getLanguageFlag(code: string | null | undefined): string {
  const cc = getCountryCodeForLanguage(code);
  if (!cc) return "🌐";
  const A = 0x1f1e6;
  const base = "A".charCodeAt(0);
  const chars = cc.toUpperCase().split("").map((c) => A + (c.charCodeAt(0) - base));
  return String.fromCodePoint(...chars);
}
