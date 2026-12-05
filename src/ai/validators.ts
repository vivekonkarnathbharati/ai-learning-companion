import type {
  ClaimsExtractionResult,
  EvaluatorResult,
  IntentType,
  MisconceptionType,
} from "@/core/types";

export const VALID_INTENTS = new Set<IntentType>([
  "answer",
  "off_topic",
  "empty",
  "injection",
  "show_solution",
]);

export const VALID_MISCONCEPTIONS = new Set<MisconceptionType>([
  "LINEAR_SCAN",
  "WRONG_MID",
  "WRONG_UPDATE",
  "MISSING_STEPS",
  "COUNT_WRONG",
  "NONE",
]);

/**
 * Runtime validator for Claims Extractor JSON output.
 */
export function isValidClaimsResult(
  raw: unknown
): raw is ClaimsExtractionResult {
  if (!raw || typeof raw !== "object") return false;
  const r = raw as Record<string, unknown>;
  if (typeof r.intent !== "string" || !VALID_INTENTS.has(r.intent as IntentType)) {
    return false;
  }
  if (typeof r.answerOnly !== "boolean") return false;
  if (!r.claims || typeof r.claims !== "object") return false;
  const c = r.claims as Record<string, unknown>;
  if (
    !Array.isArray(c.mids) ||
    !Array.isArray(c.midValues) ||
    !Array.isArray(c.updates) ||
    typeof c.describesLinearScan !== "boolean"
  ) {
    return false;
  }
  if (!r.evidence || typeof r.evidence !== "object") return false;
  const e = r.evidence as Record<string, unknown>;
  return (
    typeof e.midSequence === "string" &&
    typeof e.boundaryUpdates === "string" &&
    typeof e.finalIndex === "string" &&
    typeof e.midCount === "string"
  );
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
    typeof r.gapSummary === "string" &&
    typeof r.evidenceSummary === "string"
  );
}

/**
 * Runtime validator for legacy Evaluator JSON output with enum membership checks.
 */
export function isValidEvaluatorResult(raw: unknown): raw is EvaluatorResult {
  if (!raw || typeof raw !== "object") return false;
  const r = raw as Record<string, unknown>;
  if (!r.rubric || typeof r.rubric !== "object") return false;
  const rub = r.rubric as Record<string, unknown>;
  const boolKeys = [
    "initialBounds",
    "midSequence",
    "boundaryUpdates",
    "finalIndex",
    "midCount",
  ];
  if (!boolKeys.every((k) => typeof rub[k] === "boolean")) return false;
  if (typeof r.intent !== "string" || !VALID_INTENTS.has(r.intent as IntentType)) {
    return false;
  }
  if (
    typeof r.misconception !== "string" ||
    !VALID_MISCONCEPTIONS.has(r.misconception as MisconceptionType)
  ) {
    return false;
  }
  return (
    typeof r.answerOnly === "boolean" &&
    typeof r.missingInfo === "string" &&
    typeof r.observedGap === "string" &&
    typeof r.evidenceSummary === "string"
  );
}
