/**
 * Three-tier cache for Wikipedia dish photos:
 *   1. In-memory Map (per session, LRU, 200 entries)
 *   2. localStorage (across sessions, TTL 30d for hits / 7d for misses, ~150 entries)
 *   3. Shared DB table `dish_image_cache` (across all users)
 *
 * Only stores URLs (~150 B each), not the images themselves —
 * the browser HTTP-caches the actual bytes.
 */

import { supabase } from "@/integrations/supabase/client";

const LS_KEY = "tolk:dish-cache:v1";
const MEM_LIMIT = 200;
const LS_LIMIT = 150;
const HIT_TTL_MS = 30 * 24 * 3600 * 1000; // 30 days
const MISS_TTL_MS = 7 * 24 * 3600 * 1000; // 7 days

type CacheEntry = { url: string | null; ts: number };
type LSPayload = { entries: [string, CacheEntry][] };

const memCache = new Map<string, CacheEntry>();

function normTitle(t: string) {
  return t.normalize("NFC").trim().toLowerCase();
}

function makeKey(wikipediaTitle: string, languageCode: string) {
  return `${languageCode || "shared"}::${normTitle(wikipediaTitle)}`;
}

function isFresh(entry: CacheEntry): boolean {
  const ttl = entry.url ? HIT_TTL_MS : MISS_TTL_MS;
  return Date.now() - entry.ts < ttl;
}

// ---------- Layer 1: memory ----------
function memGet(key: string): CacheEntry | null {
  const e = memCache.get(key);
  if (!e) return null;
  if (!isFresh(e)) {
    memCache.delete(key);
    return null;
  }
  // refresh LRU position
  memCache.delete(key);
  memCache.set(key, e);
  return e;
}

function memSet(key: string, entry: CacheEntry) {
  memCache.delete(key);
  memCache.set(key, entry);
  while (memCache.size > MEM_LIMIT) {
    const firstKey = memCache.keys().next().value;
    if (firstKey === undefined) break;
    memCache.delete(firstKey);
  }
}

// ---------- Layer 2: localStorage ----------
function lsRead(): Map<string, CacheEntry> {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return new Map();
    const data = JSON.parse(raw) as LSPayload;
    return new Map(data.entries || []);
  } catch {
    return new Map();
  }
}

function lsWrite(map: Map<string, CacheEntry>) {
  try {
    while (map.size > LS_LIMIT) {
      const firstKey = map.keys().next().value;
      if (firstKey === undefined) break;
      map.delete(firstKey);
    }
    const payload: LSPayload = { entries: Array.from(map.entries()) };
    localStorage.setItem(LS_KEY, JSON.stringify(payload));
  } catch {
    // localStorage full or unavailable — silently ignore
  }
}

function lsGet(key: string): CacheEntry | null {
  const map = lsRead();
  const e = map.get(key);
  if (!e) return null;
  if (!isFresh(e)) {
    map.delete(key);
    lsWrite(map);
    return null;
  }
  // touch LRU
  map.delete(key);
  map.set(key, e);
  lsWrite(map);
  return e;
}

function lsSet(key: string, entry: CacheEntry) {
  const map = lsRead();
  map.delete(key);
  map.set(key, entry);
  lsWrite(map);
}

// ---------- Layer 3: shared DB ----------
async function dbGet(wikipediaTitle: string, languageCode: string): Promise<string | null | undefined> {
  try {
    const { data, error } = await supabase
      .from("dish_image_cache")
      .select("image_url")
      .eq("wikipedia_title", wikipediaTitle)
      .eq("language_code", languageCode)
      .maybeSingle();
    if (error) return undefined;
    if (!data) return undefined;
    return data.image_url; // may be null = cached miss
  } catch {
    return undefined;
  }
}

async function dbUpsert(opts: {
  wikipediaTitle: string;
  languageCode: string;
  dishName?: string;
  imageUrl: string | null;
}) {
  try {
    // Try update first to bump hits + last_used_at, fall back to insert
    const { data: existing } = await supabase
      .from("dish_image_cache")
      .select("id, hits")
      .eq("wikipedia_title", opts.wikipediaTitle)
      .eq("language_code", opts.languageCode)
      .maybeSingle();

    if (existing) {
      await supabase
        .from("dish_image_cache")
        .update({
          hits: (existing.hits ?? 1) + 1,
          last_used_at: new Date().toISOString(),
          // Only overwrite image_url if we now have a real URL
          ...(opts.imageUrl ? { image_url: opts.imageUrl } : {}),
        })
        .eq("id", existing.id);
    } else {
      await supabase.from("dish_image_cache").insert({
        wikipedia_title: opts.wikipediaTitle,
        language_code: opts.languageCode,
        dish_name: opts.dishName ?? null,
        image_url: opts.imageUrl,
        source: "wikipedia",
      });
    }
  } catch (e) {
    console.warn("[dishImageCache] DB write failed", e);
  }
}

// ---------- Wikipedia fetch ----------
async function fetchFromWikipedia(title: string): Promise<string | null> {
  try {
    const res = await fetch(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`,
      { headers: { Accept: "application/json" } },
    );
    if (!res.ok) return null;
    const json = await res.json();
    return json?.originalimage?.source || json?.thumbnail?.source || null;
  } catch {
    return null;
  }
}

// ---------- Public API ----------
export interface GetDishImageInput {
  wikipediaTitle: string;
  languageCode?: string;
  dishName?: string;
}

export interface GetDishImageResult {
  imageUrl: string | null;
  fromCache: "memory" | "localStorage" | "db" | "wikipedia";
}

export async function getDishImage(input: GetDishImageInput): Promise<GetDishImageResult> {
  const wikipediaTitle = input.wikipediaTitle.trim();
  const languageCode = (input.languageCode || "shared").toLowerCase();
  const key = makeKey(wikipediaTitle, languageCode);

  // 1. memory
  const memHit = memGet(key);
  if (memHit) return { imageUrl: memHit.url, fromCache: "memory" };

  // 2. localStorage
  const lsHit = lsGet(key);
  if (lsHit) {
    memSet(key, lsHit);
    return { imageUrl: lsHit.url, fromCache: "localStorage" };
  }

  // 3. DB
  const dbHit = await dbGet(wikipediaTitle, languageCode);
  if (dbHit !== undefined) {
    const entry: CacheEntry = { url: dbHit, ts: Date.now() };
    memSet(key, entry);
    lsSet(key, entry);
    // fire-and-forget bump
    void dbUpsert({
      wikipediaTitle,
      languageCode,
      dishName: input.dishName,
      imageUrl: dbHit,
    });
    return { imageUrl: dbHit, fromCache: "db" };
  }

  // 4. Wikipedia (fresh fetch)
  const url = await fetchFromWikipedia(wikipediaTitle);
  const entry: CacheEntry = { url, ts: Date.now() };
  memSet(key, entry);
  lsSet(key, entry);
  void dbUpsert({
    wikipediaTitle,
    languageCode,
    dishName: input.dishName,
    imageUrl: url,
  });
  return { imageUrl: url, fromCache: "wikipedia" };
}
