import { MAX_INPUT_LENGTH } from "@/core/flow";
import { buildVerifiedEvidenceLedger, gradeClaims } from "@/core/grader";
import type { EvaluatorResult, FallbackReason, TurnRequest } from "@/core/types";
import { fallbackEvaluate } from "./fallback";
import {
  type GeminiConfig,
  isQuotaOrOverloadError,
  withDeadline,
} from "./geminiClient";
import { detectPromptInjection, isPlainShowSolutionRequest } from "./guardrails";
import { buildExtractorPrompt, EXTRACTOR_SYSTEM_INSTRUCTION } from "./prompts";
import { CLAIMS_SCHEMA } from "./schemas";
import { isValidClaimsResult } from "./validators";

/** Result returned by {@link evaluateAttempt}. */
export interface EvalOutcome {
  result: EvaluatorResult;
  fallbackReason: FallbackReason;
  modelUsed: string;
}

/**
 * Extracts learner claims via Gemini (`CLAIMS_SCHEMA`) and grades them
 * deterministically using `gradeClaims`, falling back cleanly on error.
 */
export async function evaluateAttempt(
  req: TurnRequest,
  gemini: GeminiConfig | null,
  deadline: number
): Promise<EvalOutcome> {
  const trimmed = req.input.slice(0, MAX_INPUT_LENGTH).trim();

  if (req.explicitShowSolution) {
    return { result: fallbackEvaluate("show solution"), fallbackReason: null, modelUsed: "deterministic" };
  }
  if (!trimmed || detectPromptInjection(trimmed) || isPlainShowSolutionRequest(trimmed)) {
    return { result: fallbackEvaluate(trimmed), fallbackReason: null, modelUsed: "deterministic" };
  }
  if (!gemini) {
    return { result: fallbackEvaluate(trimmed), fallbackReason: "provider", modelUsed: "fallback" };
  }

  let sawInvalidOutput = false;
  const priorLearner = req.state.messages
    .filter((m) => m.role === "learner")
    .map((m) => m.content)
    .join("\n");
  const fullTranscript = priorLearner ? `${priorLearner}\n${trimmed}` : trimmed;

  for (const model of gemini.models) {
    if (Date.now() >= deadline) break;
    try {
      const response = await withDeadline(
        gemini.client.models.generateContent({
          model,
          contents: buildExtractorPrompt(req.state, trimmed),
          config: {
            systemInstruction: EXTRACTOR_SYSTEM_INSTRUCTION,
            responseMimeType: "application/json",
            responseSchema: CLAIMS_SCHEMA,
            temperature: 0.1,
          },
        }),
        deadline
      );

      const text = response.text?.trim();
      if (!text) {
        sawInvalidOutput = true;
        continue;
      }
      const parsed: unknown = JSON.parse(text);
      if (!isValidClaimsResult(parsed)) {
        sawInvalidOutput = true;
        continue;
      }

      const intent =
        parsed.intent === "show_solution" && trimmed.length > 120
          ? "answer"
          : parsed.intent;
      const graded = gradeClaims(parsed.claims);
      const ledger = buildVerifiedEvidenceLedger(
        graded.rubric,
        parsed.evidence,
        fullTranscript
      );
      const shownLabels = ledger
        .filter((item) => item.shown)
        .map((item) => item.item.split(" (")[0]);

      return {
        result: {
          rubric: graded.rubric,
          intent,
          misconception: graded.misconception,
          hintFocus: graded.hintFocus,
          answerOnly: parsed.answerOnly,
          missingInfo: parsed.answerOnly ? "Explanation steps" : "",
          observedGap: graded.hintFocus,
          evidenceSummary:
            shownLabels.length > 0
              ? `You demonstrated: ${shownLabels.join(", ")}.`
              : "Your explanation did not yet include the required Binary Search trace steps.",
          evidenceLedger: ledger,
        },
        fallbackReason: null,
        modelUsed: model,
      };
    } catch (err) {
      if (!isQuotaOrOverloadError(err)) sawInvalidOutput = true;
    }
  }

  return {
    result: fallbackEvaluate(trimmed),
    fallbackReason: sawInvalidOutput ? "invalid_output" : "provider",
    modelUsed: "fallback",
  };
}
