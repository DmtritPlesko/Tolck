// Shared helper: load a language profile and build a compact
// GRAMMAR CONTRACT block + MGP self-check rules that we inject as the
// first part of the system prompt of every generator (exercises,
// exercise content, mini-course). Goal: anchor every generated form
// to an explicit rule from the Language Analysis Block (LAB) and
// force structural self-verification before output.
//
// Source: rare-language-processor skill, Phase 2 (Material Generation
// Protocol). Kept short on purpose — we do not want to blow up the
// context window on every call.

import { createClient, SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

interface IrregularForm {
  lemma?: string;
  forms?: string;
}

interface CaseRule {
  name?: string;
  function?: string;
  exampleSuffix?: string;
}

interface MorphologicalProfile {
  nouns?: {
    genderSystem?: string;
    caseSystem?: CaseRule[];
    numberMarking?: string;
    definiteness?: string;
  };
  verbs?: {
    tenseAspectMood?: string;
    agreement?: string;
    irregulars?: IrregularForm[];
    negationStrategy?: string;
  };
  adjectives?: {
    agreesWith?: string[];
    position?: string;
  };
  obligatoryMorphology?: string[];
}

interface SyntacticProfile {
  questionFormation?: string;
  negationPosition?: string;
  relativeClauseStrategy?: string;
  pragmaticFlexibility?: string;
}

interface GenerationRisk {
  risk?: string;
  mitigation?: string;
}

export interface LanguageProfileRow {
  id?: string;
  language_code?: string | null;
  language_name?: string | null;
  language_variant?: string | null;
  language_family?: string | null;
  dialect_label?: string | null;
  parent_profile_id?: string | null;
  created_by?: string | null;
  is_confirmed?: boolean | null;
  documentation_level?: string | null;

  writing_system?: string | null;
  morphological_type?: string | null;
  word_order?: string | null;
  morphological_profile?: MorphologicalProfile | null;
  phonological_processes?: string[] | null;
  syntactic_profile?: SyntacticProfile | null;
  generation_risks?: GenerationRisk[] | null;
  generation_mode?: string | null;
  confidence_score?: number | null;
  uncertain_areas?: string[] | null;
  grammatical_categories?: Record<string, unknown> | null;
  phonetic_system?: Record<string, unknown> | null;
}

function getServiceClient(): SupabaseClient {
  return createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );
}

/**
 * Normalized alias map: human language name (any of RU/EN spellings) → ISO code.
 * Needed because generators historically passed free-form language labels
 * ("Финский" / "Finnish" / "suomi"), which never matched language_code.
 */
const NAME_TO_CODE: Record<string, string> = {
  английский: "en", english: "en",
  русский: "ru", russian: "ru",
  французский: "fr", french: "fr",
  немецкий: "de", german: "de", deutsch: "de",
  испанский: "es", spanish: "es", español: "es",
  итальянский: "it", italian: "it",
  португальский: "pt", portuguese: "pt",
  китайский: "zh", chinese: "zh",
  японский: "ja", japanese: "ja",
  корейский: "ko", korean: "ko",
  арабский: "ar", arabic: "ar",
  турецкий: "tr", turkish: "tr", türkçe: "tr",
  польский: "pl", polish: "pl",
  украинский: "uk", ukrainian: "uk",
  финский: "fi", finnish: "fi", suomi: "fi",
  эстонский: "et", estonian: "et",
  венгерский: "hu", hungarian: "hu",
  латышский: "lv", latvian: "lv",
  литовский: "lt", lithuanian: "lt",
  чешский: "cs", czech: "cs",
  шведский: "sv", swedish: "sv",
  норвежский: "no", norwegian: "no",
  датский: "da", danish: "da",
  нидерландский: "nl", голландский: "nl", dutch: "nl",
  иврит: "he", hebrew: "he",
  хинди: "hi", hindi: "hi",
  греческий: "el", greek: "el",
  татарский: "tt", tatar: "tt",
  башкирский: "ba", bashkir: "ba",
  чувашский: "chv", chuvash: "chv",
  якутский: "sah", yakut: "sah", саха: "sah",
  удмуртский: "udm", udmurt: "udm",
  марийский: "mhr", mari: "mhr",
  коми: "kpv", komi: "kpv",
  бурятский: "bua", buryat: "bua",
  тувинский: "tyv", tuvan: "tyv",
  калмыцкий: "xal", kalmyk: "xal",
  чеченский: "che", chechen: "che",
  аварский: "ava", avar: "ava",
  кабардинский: "kbd", kabardian: "kbd",
  осетинский: "oss", ossetian: "oss",
  карачаевобалкарский: "krc",
  крымскотатарский: "crh",
};

function normalizeLabel(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\(.*?\)/g, " ")
    .replace(/язык|language/g, " ")
    .replace(/[^\p{L}\p{N}]+/gu, "")
    .trim();
}

/** Best-effort conversion of a free-form language label into an ISO code. */
export function labelToCode(raw?: string | null): string | null {
  if (!raw) return null;
  const norm = normalizeLabel(raw);
  if (!norm) return null;
  if (NAME_TO_CODE[norm]) return NAME_TO_CODE[norm];
  // Already a code?
  if (/^[a-z]{2,3}$/.test(norm)) return norm;
  return null;
}

/**
 * Looks up a language profile by language code, variant, or human-readable
 * name. Returns the most recently updated match, or null.
 *
 * Lookup order: explicit code → code derived from the label → fuzzy name match.
 */
export async function loadLanguageProfile(opts: {
  code?: string | null;
  variant?: string | null;
  name?: string | null;
}): Promise<LanguageProfileRow | null> {
  const { code, variant, name } = opts;
  if (!code && !name) return null;

  const supabase = getServiceClient();

  const base = () =>
    supabase
      .from("language_profiles")
      .select("*")
      .order("is_confirmed", { ascending: false })
      .order("updated_at", { ascending: false })
      .limit(1);

  const candidateCodes = [code, labelToCode(code), labelToCode(name)]
    .filter((c): c is string => !!c)
    .filter((c, i, arr) => arr.indexOf(c) === i);

  for (const c of candidateCodes) {
    let q = base().ilike("language_code", c);
    if (variant) q = q.eq("language_variant", variant);
    const { data } = await q.maybeSingle();
    if (data) return data as unknown as LanguageProfileRow;

    // Retry without the variant filter — a base profile is better than none.
    if (variant) {
      const { data: fallback } = await base().ilike("language_code", c).maybeSingle();
      if (fallback) return fallback as unknown as LanguageProfileRow;
    }
  }

  if (name) {
    const { data, error } = await base()
      .or(`language_name.ilike.${name},language_name.ilike.%${name}%`)
      .maybeSingle();
    if (error) {
      console.warn("[grammar-contract] profile lookup failed:", error.message);
      return null;
    }
    if (data) return data as unknown as LanguageProfileRow;
  }

  return null;
}

export interface ProfileResolution {
  profile: LanguageProfileRow | null;
  profileId: string | null;
  /** Where the profile came from — surfaced to the client for diagnostics. */
  source: "id" | "module" | "course" | "lesson" | "label" | "none";
}

async function fetchProfileById(id: string): Promise<LanguageProfileRow | null> {
  const supabase = getServiceClient();
  const { data, error } = await supabase
    .from("language_profiles")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) {
    console.warn("[grammar-contract] profile by id failed:", error.message);
    return null;
  }
  return (data as unknown as LanguageProfileRow) ?? null;
}

/**
 * Single entry point every generator must use. Resolves the language profile
 * from the strongest available signal:
 *   explicit profile id → module link → parent course link → lesson's module
 *   → free-form language label (last resort).
 *
 * Always logs the resolution so "generated without a knowledge base" is
 * visible in the function logs instead of silently degrading quality.
 */
export async function resolveLanguageProfile(opts: {
  profileId?: string | null;
  moduleId?: string | null;
  lessonId?: string | null;
  courseId?: string | null;
  code?: string | null;
  variant?: string | null;
  name?: string | null;
}): Promise<ProfileResolution> {
  const supabase = getServiceClient();

  const done = (
    profile: LanguageProfileRow | null,
    source: ProfileResolution["source"],
  ): ProfileResolution => {
    if (profile?.id) {
      console.log(
        `[grammar-contract] profile resolved via ${source}: ${profile.language_name ?? profile.language_code} (${profile.id})`,
      );
    } else {
      console.warn(
        `[grammar-contract] NO language profile found (label="${opts.name ?? opts.code ?? "?"}") — falling back to CONSERVATIVE generation`,
      );
    }
    return { profile, profileId: profile?.id ?? null, source: profile ? source : "none" };
  };

  if (opts.profileId) {
    const p = await fetchProfileById(opts.profileId);
    if (p) return done(p, "id");
  }

  let moduleId = opts.moduleId ?? null;
  let courseId = opts.courseId ?? null;
  let label = opts.name ?? null;

  if (!moduleId && opts.lessonId) {
    const { data } = await supabase
      .from("lessons")
      .select("module_id")
      .eq("id", opts.lessonId)
      .maybeSingle();
    if (data?.module_id) moduleId = data.module_id;
  }

  if (moduleId) {
    const { data } = await supabase
      .from("modules")
      .select("language_profile_id, course_id, target_language")
      .eq("id", moduleId)
      .maybeSingle();
    if (data?.language_profile_id) {
      const p = await fetchProfileById(data.language_profile_id);
      if (p) return done(p, "module");
    }
    if (!courseId && data?.course_id) courseId = data.course_id;
    if (!label && data?.target_language) label = data.target_language;
  }

  if (courseId) {
    const { data } = await supabase
      .from("courses")
      .select("language_profile_id")
      .eq("id", courseId)
      .maybeSingle();
    if (data?.language_profile_id) {
      const p = await fetchProfileById(data.language_profile_id);
      if (p) {
        // Self-heal: cache the link on the module so next time it is one hop.
        if (moduleId) {
          await supabase
            .from("modules")
            .update({ language_profile_id: p.id })
            .eq("id", moduleId)
            .is("language_profile_id", null);
        }
        return done(p, "course");
      }
    }
  }

  const byLabel = await loadLanguageProfile({
    code: opts.code ?? null,
    variant: opts.variant ?? null,
    name: label,
  });
  if (byLabel && moduleId) {
    await supabase
      .from("modules")
      .update({ language_profile_id: byLabel.id })
      .eq("id", moduleId)
      .is("language_profile_id", null);
  }
  return done(byLabel, "label");
}


function listOrDash(items?: string[] | null, limit = 6): string {
  if (!items?.length) return "—";
  return items.slice(0, limit).join("; ");
}

function casesBlock(cases?: CaseRule[] | null): string {
  if (!cases?.length) return "—";
  return cases
    .slice(0, 8)
    .map((c) =>
      [c.name, c.function ? `(${c.function})` : "", c.exampleSuffix ? `→ ${c.exampleSuffix}` : ""]
        .filter(Boolean)
        .join(" "),
    )
    .join("; ");
}

function irregularsBlock(items?: IrregularForm[] | null): string {
  if (!items?.length) return "—";
  return items
    .slice(0, 8)
    .map((i) => `${i.lemma ?? "?"}: ${i.forms ?? "?"}`)
    .join(" | ");
}

/**
 * Builds the compact GRAMMAR CONTRACT system-prompt block from a
 * language profile. Kept under ~1.5 KB so it can be prepended to any
 * generation prompt without bloating the context window.
 *
 * If profile is null/incomplete, returns a defensive prompt that puts
 * the model into CONSERVATIVE mode (skill Phase 1, doc level UNKNOWN).
 */
export function buildGrammarContract(profile: LanguageProfileRow | null): string {
  if (!profile) {
    return `
═══════════ GRAMMAR CONTRACT (CONSERVATIVE MODE) ═══════════
No verified language profile is available for this target language.
- Use ONLY structures that appear in the user-provided vocabulary/sentences.
- Do NOT invent inflections, agreement, or word order from general knowledge.
- Mark every generated sentence with: "uncertain": true.
- Prefer the simplest possible declarative present-tense form.
════════════════════════════════════════════════════════════
`.trim();
  }

  const mp = profile.morphological_profile ?? {};
  const sp = profile.syntactic_profile ?? {};
  const conservative =
    profile.generation_mode === "CONSERVATIVE" ||
    profile.documentation_level === "SPARSE" ||
    profile.documentation_level === "UNKNOWN" ||
    (typeof profile.confidence_score === "number" && profile.confidence_score < 0.6);

  const risks = (profile.generation_risks ?? [])
    .slice(0, 5)
    .map((r, i) => `  ${i + 1}. ${r.risk ?? "?"} → mitigation: ${r.mitigation ?? "—"}`)
    .join("\n");

  return `
═══════════ GRAMMAR CONTRACT — ${profile.language_name ?? profile.language_code ?? "target language"} ═══════════
DOC LEVEL: ${profile.documentation_level ?? "UNSPECIFIED"} | MODE: ${conservative ? "CONSERVATIVE" : "STANDARD"} | CONFIDENCE: ${profile.confidence_score ?? "n/a"}
FAMILY: ${profile.language_family ?? "—"} | SCRIPT: ${profile.writing_system ?? "—"} | TYPE: ${profile.morphological_type ?? "—"}
WORD ORDER: ${profile.word_order ?? "—"}

NOUN RULES:
  Gender: ${mp.nouns?.genderSystem ?? "—"}
  Cases:  ${casesBlock(mp.nouns?.caseSystem)}
  Number: ${mp.nouns?.numberMarking ?? "—"} | Definiteness: ${mp.nouns?.definiteness ?? "—"}

VERB RULES:
  TAM: ${mp.verbs?.tenseAspectMood ?? "—"}
  Agreement: ${mp.verbs?.agreement ?? "—"}
  Negation: ${mp.verbs?.negationStrategy ?? "—"}
  Irregulars (be/have/go/come/do/say): ${irregularsBlock(mp.verbs?.irregulars)}

ADJECTIVES:
  Agrees with: ${listOrDash(mp.adjectives?.agreesWith)} | Position: ${mp.adjectives?.position ?? "—"}

OTHER OBLIGATORY MORPHOLOGY: ${listOrDash(mp.obligatoryMorphology)}
PHONOLOGICAL PROCESSES: ${listOrDash(profile.phonological_processes)}

SYNTAX:
  Questions: ${sp.questionFormation ?? "—"} | Negation pos: ${sp.negationPosition ?? "—"}
  Relative clauses: ${sp.relativeClauseStrategy ?? "—"} | Pragmatic flexibility: ${sp.pragmaticFlexibility ?? "—"}

TOP GENERATION RISKS (must actively avoid):
${risks || "  — (none captured)"}

UNCERTAIN AREAS: ${listOrDash(profile.uncertain_areas)}

════════════════════════════════════════════════════════════
MGP RULES — apply to EVERY target-language sentence you write:
1. ANCHOR EVERY FORM. Each word's form must be explainable by a rule above.
   If no rule covers it → do not write it. Use a simpler structure instead.
2. MINIMAL COMPLEXITY FIRST. Default to declarative present-tense, regular forms.
3. SELF-VERIFY each sentence against this 8-item checklist (mentally, before output):
     □ Word order matches WORD ORDER above
     □ All obligatory agreement morphology present
     □ Case / postposition correct for each noun's role
     □ Verb form correct for tense / aspect / mood
     □ Negation uses the strategy listed above
     □ No calque from English / Russian
     □ Vowel harmony / phonological processes applied where listed
     □ Consistent with other sentences in the same lesson
4. FLAG UNCERTAINTY. If you are NOT fully confident in a form, do not silently
   guess — replace it with a simpler verified structure, or omit the example.
${conservative ? "5. CONSERVATIVE MODE: use ONLY structures attested in the user vocabulary." : ""}
════════════════════════════════════════════════════════════
`.trim();
}

export interface LearnedRuleRow {
  id: string;
  rule_category: string;
  rule_summary: string;
  rule_detail: Record<string, unknown> | null;
  confidence: number;
  evidence_count: number;
}

/**
 * Fetch top validated learned rules for a profile (with inheritance from
 * parent dialect profile, handled in the SQL RPC).
 */
export async function loadLearnedRules(
  profileId: string | null | undefined,
  maxRules = 15,
): Promise<LearnedRuleRow[]> {
  if (!profileId) return [];
  const supabase = getServiceClient();
  const { data, error } = await supabase.rpc("get_top_learned_rules", {
    profile_id: profileId,
    max_rules: maxRules,
  });
  if (error) {
    console.warn("[grammar-contract] learned rules lookup failed:", error.message);
    return [];
  }
  return (data ?? []) as LearnedRuleRow[];
}

/**
 * Render a compact block of validated learned rules to append to the
 * Grammar Contract. Each rule shows: category, summary, and concise
 * wrong→correct examples when available.
 */
export function renderLearnedRules(rules: LearnedRuleRow[]): string {
  if (!rules?.length) return "";
  const lines = rules.slice(0, 15).map((r, i) => {
    const d = (r.rule_detail ?? {}) as {
      wrong_example?: string;
      correct_example?: string;
    };
    const ex =
      d.wrong_example && d.correct_example
        ? `   ✗ ${String(d.wrong_example).slice(0, 80)}  →  ✓ ${String(d.correct_example).slice(0, 80)}`
        : "";
    return `${i + 1}. [${r.rule_category}] ${r.rule_summary}${ex ? "\n" + ex : ""}`;
  });

  return `
════════════ VERIFIED PATTERNS FROM CORPUS & USER CORRECTIONS ════════════
The following rules were learned from real learner corrections and uploaded
materials. They override your general knowledge. APPLY them strictly:

${lines.join("\n")}

If a sentence you are about to generate violates any of these rules, rewrite
it before output. These patterns reflect verified usage in this language /
dialect community.
════════════════════════════════════════════════════════════════════════════
`.trim();
}

/**
 * Convenience: build full grammar contract + learned rules in one go.
 */
export async function buildFullContract(
  profile: LanguageProfileRow | null,
): Promise<string> {
  const base = buildGrammarContract(profile);
  if (!profile?.id) return base;
  const rules = await loadLearnedRules(profile.id, 15);
  const rulesBlock = renderLearnedRules(rules);
  return rulesBlock ? `${base}\n\n${rulesBlock}` : base;
}
