import { supabase } from "@/integrations/supabase/client";

// Types for language profile
export interface LanguageIdentification {
  name: string;
  code: string;
  variant?: string;
  family?: string;
  subfamily?: string;
  confidence: number;
}

export interface PhoneticSystem {
  vowels?: string[];
  consonants?: string[];
  stressPattern?: string;
  tones?: string;
  confidence?: number;
}

export interface GrammaticalCategories {
  tense?: string[];
  aspect?: string[];
  mood?: string[];
  case?: string[];
  gender?: string[];
  number?: string[];
  person?: string[];
  otherCategories?: Record<string, string[]>;
  confidence?: number;
}

export interface LearningRecommendations {
  sequence: string[];
  commonDifficulties: string[];
  typicalMistakes: string[];
  estimatedDifficulty?: string;
  confidence?: number;
}

export interface CulturalContext {
  formalityLevels?: string[];
  addressForms?: string[];
  politenessMarkers?: string[];
  culturalSensitivities?: string[];
  taboos?: string[];
  confidence?: number;
}

export interface LanguageProfile {
  id?: string;
  language_code: string;
  language_name: string;
  language_variant?: string;
  language_family?: string;
  language_subfamily?: string;
  is_confirmed: boolean;
  confirmation_test_data?: Record<string, unknown>;
  confidence_score?: number;
  writing_system?: string;
  morphological_type?: string;
  word_order?: string;
  phonetic_system?: PhoneticSystem;
  grammatical_categories?: GrammaticalCategories;
  syntactic_features?: Record<string, unknown>;
  core_vocabulary?: Record<string, unknown>;
  functional_words?: Record<string, unknown>;
  word_formation_patterns?: Record<string, unknown>;
  learning_sequence?: string[];
  common_difficulties?: string[];
  typical_mistakes?: string[];
  cultural_context?: CulturalContext;
  cultural_notes?: string;
  documentation_level?: string | null;
  morphological_profile?: MorphologicalProfile | null;
  phonological_processes?: string[] | null;
  syntactic_profile?: SyntacticProfile | null;
  generation_risks?: GenerationRisk[] | null;
  generation_mode?: string | null;
  uncertain_areas?: string[] | null;
  analysis_version?: string;
  created_by?: string;
  created_at?: string;
  updated_at?: string;
}

export interface DetectionResult {
  detectedLanguage: LanguageIdentification;
  confidence: number;
  alternativePossibilities?: Array<{
    name: string;
    code: string;
    probability: number;
  }>;
  identificationFeatures: string[];
  needsVerification: boolean;
  verificationReason?: string;
}

export interface VerificationTest {
  questions: Array<{
    id: string;
    type: "dialect" | "script" | "audience" | "formality" | "region";
    question: string;
    hint?: string;
    options: Array<{
      id: string;
      text: string;
      description?: string;
    }>;
  }>;
  languageInfo?: {
    name: string;
    family?: string;
    briefDescription?: string;
    totalSpeakers?: string;
    endangermentStatus?: "safe" | "vulnerable" | "endangered" | "severely endangered" | "critically endangered";
    interestingFact?: string;
  };
  noQuestionsReason?: string;
}

export interface VerificationResult {
  isConfirmed: boolean;
  actualLanguage?: string;
  confidence: number;
  analysis: string;
}

export interface MorphologicalProfile {
  nouns?: {
    genderSystem?: string;
    caseSystem?: Array<{ name?: string; function?: string; exampleSuffix?: string }>;
    numberMarking?: string;
    definiteness?: string;
  };
  verbs?: {
    tenseAspectMood?: string;
    agreement?: string;
    negationStrategy?: string;
    irregulars?: Array<{ lemma?: string; forms?: string }>;
  };
  adjectives?: { agreesWith?: string[]; position?: string };
  obligatoryMorphology?: string[];
}

export interface SyntacticProfile {
  questionFormation?: string;
  negationPosition?: string;
  relativeClauseStrategy?: string;
  pragmaticFlexibility?: string;
}

export interface GenerationRisk {
  risk?: string;
  mitigation?: string;
}

export type DocumentationLevel = "WELL-DOCUMENTED" | "MEDIUM" | "SPARSE" | "UNKNOWN";
export type GenerationMode = "STANDARD" | "CONSERVATIVE";

export interface FullAnalysisResult {
  languageIdentification: LanguageIdentification;
  documentationLevel?: DocumentationLevel;
  generationMode?: GenerationMode;
  writingSystem: { type: string; direction: string; specialCharacters?: string[]; confidence: number };
  morphologicalType: { type: string; description: string; confidence: number };
  wordOrder: { basic: string; variations?: string[]; confidence: number };
  phoneticSystem: PhoneticSystem;
  phonologicalProcesses?: string[];
  grammaticalCategories: GrammaticalCategories;
  morphologicalProfile?: MorphologicalProfile;
  syntacticProfile?: SyntacticProfile;
  syntacticFeatures: { features: string[]; confidence: number };
  coreVocabulary: Record<string, unknown>;
  functionalWords: Record<string, unknown>;
  wordFormationPatterns: { patterns: string[]; confidence: number };
  generationRisks?: GenerationRisk[];
  learningRecommendations: LearningRecommendations;
  culturalContext: CulturalContext;
  overallConfidence: number;
  uncertainAreas: string[];
  dataLimitations?: string;
}

// ===== Caching layer =====
// Goals: speed up repeated calls to the analyze-language edge function.
// Strategy: in-memory Map + localStorage with TTL, keyed by mode + content hash.
const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const CACHE_PREFIX = "lp-cache:v1:";
const memoryCache = new Map<string, { value: unknown; expiresAt: number }>();

function hashString(s: string): string {
  // FNV-1a 32-bit — fast and good enough for cache keys.
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0;
  }
  return h.toString(16);
}

function buildCacheKey(parts: Record<string, unknown>): string {
  const norm = JSON.stringify(parts, Object.keys(parts).sort());
  return CACHE_PREFIX + hashString(norm);
}

function cacheGet<T>(key: string): T | null {
  const mem = memoryCache.get(key);
  if (mem && mem.expiresAt > Date.now()) return mem.value as T;
  if (mem) memoryCache.delete(key);
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { value: T; expiresAt: number };
    if (parsed.expiresAt > Date.now()) {
      memoryCache.set(key, { value: parsed.value, expiresAt: parsed.expiresAt });
      return parsed.value;
    }
    localStorage.removeItem(key);
  } catch {
    /* ignore quota / parse errors */
  }
  return null;
}

// Keep individual cache entries small so the auth token can always be
// persisted — a full localStorage silently breaks session refresh and
// logs users out mid-lesson.
const MAX_ENTRY_BYTES = 100 * 1024; // ~100KB per entry

function purgeExpiredEntries(): void {
  try {
    const now = Date.now();
    const stale: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith(CACHE_PREFIX)) continue;
      try {
        const raw = localStorage.getItem(k);
        if (!raw) { stale.push(k); continue; }
        const parsed = JSON.parse(raw) as { expiresAt?: number };
        if (!parsed.expiresAt || parsed.expiresAt <= now) stale.push(k);
      } catch {
        stale.push(k);
      }
    }
    stale.forEach((k) => localStorage.removeItem(k));
  } catch {
    /* ignore */
  }
}

// Clean up expired entries once on module load to free quota.
purgeExpiredEntries();

function cacheSet<T>(key: string, value: T): void {
  const expiresAt = Date.now() + CACHE_TTL_MS;
  memoryCache.set(key, { value, expiresAt });
  const serialized = JSON.stringify({ value, expiresAt });
  // Oversized values stay in memory only — never risk filling localStorage.
  if (serialized.length > MAX_ENTRY_BYTES) return;
  try {
    localStorage.setItem(key, serialized);
  } catch {
    // Quota exceeded: evict our cache entries and retry once so the
    // auth session storage is never starved of space.
    try {
      clearAnalysisCache();
      localStorage.setItem(key, serialized);
    } catch {
      /* storage full — keep in memory only */
    }
  }
}

function clearAnalysisCache(): void {
  memoryCache.clear();
  try {
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(CACHE_PREFIX)) keys.push(k);
    }
    keys.forEach((k) => localStorage.removeItem(k));
  } catch {
    /* ignore */
  }
}

class LanguageProfileService {
  // Expose cache utilities for tests / admin actions
  clearCache = clearAnalysisCache;

  // Detect language from text
  async detectLanguage(text: string): Promise<DetectionResult> {
    const key = buildCacheKey({ mode: "detect", text });
    const cached = cacheGet<DetectionResult>(key);
    if (cached) return cached;

    const { data, error } = await supabase.functions.invoke("analyze-language", {
      body: { text, mode: "detect" },
    });

    if (error) {
      console.error("Language detection error:", error);
      throw new Error(error.message || "Failed to detect language");
    }

    if (!data?.success) {
      throw new Error(data?.error || "Language detection failed");
    }

    const result = data.data as DetectionResult;
    cacheSet(key, result);
    return result;
  }

  // Generate verification test for language/dialect
  async generateVerificationTest(detectedLanguage: string, text?: string): Promise<VerificationTest> {
    const key = buildCacheKey({ mode: "generate_test", detectedLanguage, text: text || "" });
    const cached = cacheGet<VerificationTest>(key);
    if (cached) return cached;

    const { data, error } = await supabase.functions.invoke("analyze-language", {
      body: {
        text: text || undefined,
        detectedLanguage,
        mode: "generate_test"
      },
    });

    if (error) {
      console.error("Test generation error:", error);
      throw new Error(error.message || "Failed to generate verification test");
    }

    if (!data?.success) {
      throw new Error(data?.error || "Test generation failed");
    }

    const result = data.data as VerificationTest;
    cacheSet(key, result);
    return result;
  }

  // Process test answers - for metadata questions, always confirm and use answers for context
  async processTestAnswers(
    detectedLanguage: string,
    testAnswers: Record<string, string>,
    text?: string
  ): Promise<VerificationResult> {
    // For metadata questions (geography, dialects, etc.), we don't verify -
    // we accept the answers as user preferences/context for the language
    // The answers help refine the language profile, not prove correctness
    return {
      isConfirmed: true,
      confidence: 0.9,
      analysis: `Информация о языке "${detectedLanguage}" принята. Ответы будут использованы для уточнения языкового профиля.`,
    };
  }

  // Legacy method - kept for backward compatibility
  async verifyTestAnswers(
    detectedLanguage: string,
    testAnswers: Record<string, string>,
    text?: string
  ): Promise<VerificationResult> {
    return this.processTestAnswers(detectedLanguage, testAnswers, text);
  }

  // Perform full language analysis
  async analyzeLanguage(confirmedLanguage: string, text?: string): Promise<FullAnalysisResult> {
    const key = buildCacheKey({ mode: "analyze", confirmedLanguage, text: text || "" });
    const cached = cacheGet<FullAnalysisResult>(key);
    if (cached) return cached;

    const { data, error } = await supabase.functions.invoke("analyze-language", {
      body: {
        text: text || undefined,
        detectedLanguage: confirmedLanguage,
        mode: "analyze"
      },
    });

    if (error) {
      console.error("Analysis error:", error);
      throw new Error(error.message || "Failed to analyze language");
    }

    if (!data?.success) {
      throw new Error(data?.error || "Analysis failed");
    }

    const result = data.data as FullAnalysisResult;
    cacheSet(key, result);
    return result;
  }

  // Check if language profile exists
  async getExistingProfile(languageCode: string, variant?: string): Promise<LanguageProfile | null> {
    let query = supabase
      .from("language_profiles")
      .select("*")
      .eq("language_code", languageCode);

    if (variant) {
      query = query.eq("language_variant", variant);
    } else {
      query = query.is("language_variant", null);
    }

    const { data, error } = await query.maybeSingle();

    if (error) {
      console.error("Error fetching language profile:", error);
      return null;
    }

    // Cast the data to our LanguageProfile type
    if (data) {
      return {
        ...data,
        phonetic_system: data.phonetic_system as PhoneticSystem | undefined,
        grammatical_categories: data.grammatical_categories as GrammaticalCategories | undefined,
        syntactic_features: data.syntactic_features as Record<string, unknown> | undefined,
        core_vocabulary: data.core_vocabulary as Record<string, unknown> | undefined,
        functional_words: data.functional_words as Record<string, unknown> | undefined,
        word_formation_patterns: data.word_formation_patterns as Record<string, unknown> | undefined,
        learning_sequence: data.learning_sequence as string[] | undefined,
        common_difficulties: data.common_difficulties as string[] | undefined,
        typical_mistakes: data.typical_mistakes as string[] | undefined,
        cultural_context: data.cultural_context as CulturalContext | undefined,
        confirmation_test_data: data.confirmation_test_data as Record<string, unknown> | undefined,
      } as unknown as LanguageProfile;
    }

    return null;
  }

  // Get profile by ID
  async getProfileById(profileId: string): Promise<LanguageProfile | null> {
    const { data, error } = await supabase
      .from("language_profiles")
      .select("*")
      .eq("id", profileId)
      .maybeSingle();

    if (error) {
      console.error("Error fetching language profile:", error);
      return null;
    }

    if (data) {
      return {
        ...data,
        phonetic_system: data.phonetic_system as PhoneticSystem | undefined,
        grammatical_categories: data.grammatical_categories as GrammaticalCategories | undefined,
        syntactic_features: data.syntactic_features as Record<string, unknown> | undefined,
        core_vocabulary: data.core_vocabulary as Record<string, unknown> | undefined,
        functional_words: data.functional_words as Record<string, unknown> | undefined,
        word_formation_patterns: data.word_formation_patterns as Record<string, unknown> | undefined,
        learning_sequence: data.learning_sequence as string[] | undefined,
        common_difficulties: data.common_difficulties as string[] | undefined,
        typical_mistakes: data.typical_mistakes as string[] | undefined,
        cultural_context: data.cultural_context as CulturalContext | undefined,
        confirmation_test_data: data.confirmation_test_data as Record<string, unknown> | undefined,
      } as unknown as LanguageProfile;
    }

    return null;
  }

  // Save language profile from analysis result
  async saveProfile(
    analysisResult: FullAnalysisResult,
    userId: string,
    testData?: VerificationTest
  ): Promise<LanguageProfile> {
    const profile: Record<string, unknown> = {
      language_code: analysisResult.languageIdentification.code,
      language_name: analysisResult.languageIdentification.name,
      language_variant: analysisResult.languageIdentification.variant || null,
      language_family: analysisResult.languageIdentification.family || null,
      language_subfamily: analysisResult.languageIdentification.subfamily || null,
      is_confirmed: true,
      confidence_score: analysisResult.overallConfidence,
      confirmation_test_data: testData || null,
      writing_system: analysisResult.writingSystem?.type || null,
      morphological_type: analysisResult.morphologicalType?.type || null,
      word_order: analysisResult.wordOrder?.basic || null,
      phonetic_system: analysisResult.phoneticSystem || null,
      grammatical_categories: analysisResult.grammaticalCategories || null,
      syntactic_features: analysisResult.syntacticFeatures || null,
      core_vocabulary: analysisResult.coreVocabulary || null,
      functional_words: analysisResult.functionalWords || null,
      word_formation_patterns: analysisResult.wordFormationPatterns || null,
      learning_sequence: analysisResult.learningRecommendations?.sequence || null,
      common_difficulties: analysisResult.learningRecommendations?.commonDifficulties || null,
      typical_mistakes: analysisResult.learningRecommendations?.typicalMistakes || null,
      cultural_context: analysisResult.culturalContext || null,
      cultural_notes: analysisResult.dataLimitations || null,
      documentation_level: analysisResult.documentationLevel || null,
      generation_mode: analysisResult.generationMode || "STANDARD",
      morphological_profile: analysisResult.morphologicalProfile || null,
      phonological_processes: analysisResult.phonologicalProcesses || null,
      syntactic_profile: analysisResult.syntacticProfile || null,
      generation_risks: analysisResult.generationRisks || null,
      uncertain_areas: analysisResult.uncertainAreas || null,
      analysis_version: "2.0",
      created_by: userId,
    };

    // First try to find existing profile
    const existing = await this.getExistingProfile(
      analysisResult.languageIdentification.code,
      analysisResult.languageIdentification.variant
    );

    if (existing?.id) {
      // Update existing
      const { data, error } = await supabase
        .from("language_profiles")
        .update(profile)
        .eq("id", existing.id)
        .select()
        .single();

      if (error) {
        console.error("Error updating language profile:", error);
        throw new Error("Failed to update language profile");
      }

      return data as unknown as LanguageProfile;
    } else {
      // Insert new
      const { data, error } = await supabase
        .from("language_profiles")
        .insert(profile as never)
        .select()
        .single();

      if (error) {
        console.error("Error creating language profile:", error);
        throw new Error("Failed to create language profile");
      }

      return data as unknown as LanguageProfile;
    }
  }

  // Link course to language profile
  async linkCourseToProfile(courseId: string, profileId: string): Promise<void> {
    const { error } = await supabase
      .from("courses")
      .update({ language_profile_id: profileId })
      .eq("id", courseId);

    if (error) {
      console.error("Error linking course to profile:", error);
      throw new Error("Failed to link course to language profile");
    }
  }

  // Get all available language profiles
  async getAllProfiles(): Promise<LanguageProfile[]> {
    const { data, error } = await supabase
      .from("language_profiles")
      .select("*")
      .order("language_name");

    if (error) {
      console.error("Error fetching language profiles:", error);
      return [];
    }

    return (data || []).map(item => ({
      ...item,
      phonetic_system: item.phonetic_system as PhoneticSystem | undefined,
      grammatical_categories: item.grammatical_categories as GrammaticalCategories | undefined,
      cultural_context: item.cultural_context as CulturalContext | undefined,
    })) as unknown as LanguageProfile[];
  }
}

export const languageProfileService = new LanguageProfileService();
