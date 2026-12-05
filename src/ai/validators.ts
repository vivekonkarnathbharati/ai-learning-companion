import type {
  ClaimsExtractionResult,
  IntentType,
  MisconceptionType,
  TutorAction,
} from "@/core/types";

export const VALID_INTENTS = new Set<IntentType>([
  "answer",
  "off_topic",
  "empty",
  "injection",
  "show_solution",
]);

export const VALID_ACTIONS = new Set<TutorAction>([
  "SUMMARY",
  "REDIRECT",
  "REVEAL_AND_SUMMARY",
  "CLARIFY",
  "HINT_1",
  "HINT_2",
]);

export const VALID_MISCONCEPTIONS = new Set<MisconceptionType>([
  "LINEAR_SCAN",
  "WRONG_MID",
  "WRONG_UPDATE",
  "MISSING_STEPS",
  "COUNT_WRONG",
  "NONE",
]);

function hasStringProps(
  obj: Record<string, unknown>,
  keys: readonly string[]
): boolean {
  return keys.every((k) => typeof obj[k] === "string");
}

function isValidClaimsObject(raw: unknown): boolean {
  if (!raw || typeof raw !== "object") return false;
  const c = raw as Record<string, unknown>;
  return (
    Array.isArray(c.mids) &&
    Array.isArray(c.midValues) &&
    Array.isArray(c.updates) &&
    typeof c.describesLinearScan === "boolean"
  );
}

/**
 * Runtime validator for Claims Extractor JSON output.
 */
export function isValidClaimsResult(
  raw: unknown
): raw is ClaimsExtractionResult {
  if (!raw || typeof raw !== "object") return false;
  const r = raw as Record<string, unknown>;
  const validIntent =
    typeof r.intent === "string" && VALID_INTENTS.has(r.intent as IntentType);
  if (!validIntent || typeof r.answerOnly !== "boolean") return false;
  if (!isValidClaimsObject(r.claims)) return false;
  if (!r.evidence || typeof r.evidence !== "object") return false;

  return hasStringProps(r.evidence as Record<string, unknown>, [
    "midSequence",
    "boundaryUpdates",
    "finalIndex",
    "midCount",
  ]);
}

export interface UniversalEvalPayload {
  intent: IntentType;
  isCorrect: boolean;
  answerOnly: boolean;
  gapSummary: string;
  evidenceSummary: string;
}

/**
 * Runtime validator for Universal Evaluator JSON output.
 */
export function isValidUniversalEvalResult(
  raw: unknown
): raw is UniversalEvalPayload {
  if (!raw || typeof raw !== "object") return false;
  const r = raw as Record<string, unknown>;
  return (
    typeof r.intent === "string" &&
    VALID_INTENTS.has(r.intent as IntentType) &&
    typeof r.isCorrect === "boolean" &&
    typeof r.answerOnly === "boolean" &&
    hasStringProps(r, ["gapSummary", "evidenceSummary"])
  );
}
