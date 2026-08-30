import { supabase } from "@/integrations/supabase/client";

export interface TranslatedWord {
  word: string;
  translation: string;
}

/**
 * Suggest Russian translations for a list of words in a given source language.
 * Uses the module's pinned/target language for context.
 */
export async function suggestTranslations(params: {
  words: string[];
  sourceLanguage?: string; // human-readable e.g. "English"
  sourceLanguageCode?: string; // e.g. "en"
  targetLanguage?: string; // default "Russian"
  /** Verified language profile of the module (anchors AI to real grammar) */
  languageProfileId?: string | null;
  moduleId?: string | null;
}): Promise<TranslatedWord[]> {
  const cleaned = params.words
    .map((w) => w?.trim())
    .filter((w): w is string => !!w);
  if (cleaned.length === 0) return [];

  const { data, error } = await supabase.functions.invoke("translate-word", {
    body: {
      words: cleaned,
      sourceLanguage: params.sourceLanguage,
      sourceLanguageCode: params.sourceLanguageCode,
      targetLanguage: params.targetLanguage || "Russian",
      languageProfileId: params.languageProfileId ?? null,
      moduleId: params.moduleId ?? null,
    },
  });
  if (error) throw error;
  if (data?.error) throw new Error(data.error);
  return (data?.translations || []) as TranslatedWord[];
}

/** Convenience: translate a single word, returns the string (or empty). */
export async function suggestTranslation(
  word: string,
  sourceLanguage?: string,
  sourceLanguageCode?: string,
): Promise<string> {
  const list = await suggestTranslations({
    words: [word],
    sourceLanguage,
    sourceLanguageCode,
  });
  return list[0]?.translation ?? "";
}
