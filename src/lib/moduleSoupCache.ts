// Session-scoped cache for module-level "Soup" custom sentences.
// Prevents repeated Supabase queries when opening multiple lessons in a module.
import { supabase } from "@/integrations/supabase/client";

export type SoupDishData = { name: string; wikipediaTitle?: string; description?: string };
export type SoupSentence = { original: string; words: string[]; dish?: SoupDishData };

function normalizeDish(value: unknown): SoupDishData | undefined {
  if (!value || typeof value !== "object") return undefined;
  const raw = value as { name?: unknown; wikipediaTitle?: unknown; description?: unknown };
  const name = typeof raw.name === "string" ? raw.name.trim() : "";
  if (!name) return undefined;
  return {
    name,
    wikipediaTitle: typeof raw.wikipediaTitle === "string" && raw.wikipediaTitle.trim()
      ? raw.wikipediaTitle.trim()
      : undefined,
    description: typeof raw.description === "string" && raw.description.trim()
      ? raw.description.trim()
      : undefined,
  };
}

function normalizeSentence(value: unknown): SoupSentence | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as { original?: unknown; source?: unknown; target?: unknown; words?: unknown; dish?: unknown };
  const original = typeof raw.original === "string"
    ? raw.original.trim()
    : typeof raw.source === "string"
      ? raw.source.trim()
      : "";
  const words = Array.isArray(raw.words)
    ? raw.words.map((word) => String(word).trim()).filter(Boolean)
    : typeof raw.target === "string"
      ? raw.target.trim().split(/\s+/).filter(Boolean)
      : [];
  if (!original || words.length === 0) return null;
  const dish = normalizeDish(raw.dish);
  return dish ? { original, words, dish } : { original, words };
}


function normalizeSentences(sentences: unknown): SoupSentence[] {
  if (!Array.isArray(sentences)) return [];
  return sentences.map(normalizeSentence).filter((s): s is SoupSentence => Boolean(s));
}

const cache = new Map<string, SoupSentence[]>();
const inflight = new Map<string, Promise<SoupSentence[]>>();

export function getCachedModuleSoupSentences(moduleId: string): SoupSentence[] | undefined {
  return cache.get(moduleId);
}

export function setCachedModuleSoupSentences(moduleId: string, sentences: SoupSentence[]) {
  cache.set(moduleId, normalizeSentences(sentences));
}

export function invalidateModuleSoupSentences(moduleId: string) {
  cache.delete(moduleId);
  inflight.delete(moduleId);
}

export async function fetchModuleSoupSentences(moduleId: string): Promise<SoupSentence[]> {
  const cached = cache.get(moduleId);
  if (cached && (cached.length === 0 || cached.some((sentence) => sentence.words.length >= 3))) {
    return cached;
  }
  const pending = inflight.get(moduleId);
  if (pending) return pending;

  const p = (async () => {
    const { data } = await supabase
      .from("module_game_configs")
      .select("settings")
      .eq("module_id", moduleId)
      .eq("game_type", "soup")
      .maybeSingle();
    const settings = data?.settings as { customSentences?: unknown; sentences?: unknown } | null;
    const list = normalizeSentences(settings?.customSentences).length > 0
      ? normalizeSentences(settings?.customSentences)
      : normalizeSentences(settings?.sentences);
    cache.set(moduleId, list);
    inflight.delete(moduleId);
    return list;
  })();
  inflight.set(moduleId, p);
  return p;
}
