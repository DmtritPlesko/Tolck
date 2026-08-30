import { supabase } from "@/integrations/supabase/client";

export interface SubmitCorrectionInput {
  /** Optional: resolved server-side from module/lesson/course when missing */
  languageProfileId?: string | null;
  /** Language label used as a last-resort resolution key */
  targetLanguage?: string | null;
  originalText: string;
  correctedText: string;
  userComment?: string;
  courseId?: string | null;
  moduleId?: string | null;
  lessonId?: string | null;
  exerciseType?: string | null;
}

export interface SubmitCorrectionResult {
  ok: true;
  correctionId: string;
  ruleId: string | null;
  merged: boolean;
  rule_summary: string;
  rule_category: string;
}

/**
 * Sends a user correction of a generated sentence to the backend so the
 * AI can generalize a grammar rule from it. The rule is stored on the
 * Language Profile and injected into future generation prompts.
 */
export async function submitCorrection(
  input: SubmitCorrectionInput,
): Promise<SubmitCorrectionResult> {
  const { data, error } = await supabase.functions.invoke(
    "extract-rule-from-correction",
    { body: input },
  );
  if (error) throw error;
  if (!data?.ok) throw new Error(data?.error ?? "Unknown error");
  return data as SubmitCorrectionResult;
}

export interface LearnedRule {
  id: string;
  language_profile_id: string;
  rule_category: string;
  rule_summary: string;
  rule_detail: Record<string, unknown> | null;
  confidence: number;
  evidence_count: number;
  status: "pending" | "validated" | "rejected";
  source: string;
  validation_notes: string | null;
  created_at: string;
  updated_at: string;
}

export async function listLearnedRules(
  languageProfileId: string,
  status?: "pending" | "validated" | "rejected",
): Promise<LearnedRule[]> {
  let q = supabase
    .from("language_learned_rules")
    .select("*")
    .eq("language_profile_id", languageProfileId)
    .order("evidence_count", { ascending: false })
    .order("confidence", { ascending: false })
    .limit(200);
  if (status) q = q.eq("status", status);
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []) as LearnedRule[];
}

export async function setLearnedRuleStatus(
  ruleId: string,
  status: "validated" | "rejected",
  validationNotes?: string,
): Promise<void> {
  const { error } = await supabase
    .from("language_learned_rules")
    .update({
      status,
      validated_at: new Date().toISOString(),
      validation_notes: validationNotes ?? null,
    })
    .eq("id", ruleId);
  if (error) throw error;
}

export async function deleteLearnedRule(ruleId: string): Promise<void> {
  const { error } = await supabase
    .from("language_learned_rules")
    .delete()
    .eq("id", ruleId);
  if (error) throw error;
}
