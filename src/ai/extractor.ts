import type { Schema } from "@google/genai";
import { MAX_INPUT_LENGTH } from "@/core/flow";
import { buildVerifiedEvidenceLedger, gradeClaims } from "@/core/grader";
import type { EvaluatorResult, FallbackReason, TurnRequest } from "@/core/types";
import { fallbackEvaluate } from "./fallback";
import {
  type GeminiConfig,
  isQuotaOrOverloadError,
  withDeadline,
} from "./geminiClient";
import {
  detectPromptInjection,
  hasExplicitCustomTopic,
  isPlainShowSolutionRequest,
} from "./guardrails";
import {
  buildExtractorPrompt,
  buildUniversalEvaluatorPrompt,
  EXTRACTOR_SYSTEM_INSTRUCTION,
  UNIVERSAL_EVALUATOR_SYSTEM,
} from "./prompts";
import { CLAIMS_SCHEMA, UNIVERSAL_EVALUATOR_SCHEMA } from "./schemas";
import { isValidClaimsResult, isValidUniversalEvalResult } from "./validators";

/** Result returned by {@link evaluateAttempt}. */
export interface EvalOutcome {
  result: EvaluatorResult;
  fallbackReason: FallbackReason;
  modelUsed: string;
}

interface StructuredCallResult<T> {
  data: T | null;
  modelUsed: string;
  sawInvalidOutput: boolean;
}

async function callStructuredGemini<T>(
  gemini: GeminiConfig,
  deadline: number,
  systemInstruction: string,
  contents: string,
  responseSchema: Schema,
  validate: (raw: unknown) => raw is T
): Promise<StructuredCallResult<T>> {
  let sawInvalidOutput = false;

  for (const model of gemini.models) {
    if (Date.now() >= deadline) break;
    try {
      const response = await withDeadline(
        gemini.client.models.generateContent({
          model,
          contents,
          config: {
            systemInstruction,
            responseMimeType: "application/json",
            responseSchema,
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
      if (!validate(parsed)) {
        sawInvalidOutput = true;
        continue;
      }
      return { data: parsed, modelUsed: model, sawInvalidOutput };
    } catch (err) {
      if (!isQuotaOrOverloadError(err)) sawInvalidOutput = true;
    }
  }

  return { data: null, modelUsed: "fallback", sawInvalidOutput };
}

async function evaluateCustomTopicWithGemini(
  req: TurnRequest,
  trimmed: string,
  gemini: GeminiConfig,
  deadline: number
): Promise<EvalOutcome> {
  const res = await callStructuredGemini(
    gemini,
    deadline,
    UNIVERSAL_EVALUATOR_SYSTEM,
    buildUniversalEvaluatorPrompt(req.state, trimmed),
    UNIVERSAL_EVALUATOR_SCHEMA,
    isValidUniversalEvalResult
  );
  if (!res.data) {
    return {
      result: fallbackEvaluate(trimmed, true),
      fallbackReason: res.sawInvalidOutput ? "invalid_output" : "provider",
      modelUsed: "fallback",
    };
  }

  const intent =
    res.data.intent === "show_solution" && trimmed.length > 120
      ? "answer"
      : res.data.intent;
  const ok = res.data.isCorrect;

  return {
    result: {
      rubric: {
        initialBounds: ok,
        midSequence: ok,
        boundaryUpdates: ok,
        finalIndex: ok,
        midCount: ok,
      },
      intent,
      misconception: ok ? "NONE" : "MISSING_STEPS",
      hintFocus: "FIRST_MID",
      answerOnly: res.data.answerOnly,
      missingInfo: res.data.answerOnly ? "Explanation steps" : "",
      observedGap: res.data.gapSummary,
      evidenceSummary: res.data.evidenceSummary,
      isCustomTopic: true,
    },
    fallbackReason: null,
    modelUsed: res.modelUsed,
  };
}

/**
 * Evaluates a learner's submission via Gemini (Claims Extractor + deterministic
 * grader for Binary Search, or Universal Socratic Evaluator for custom topics),
 * falling back cleanly on error or invalid model output.
 */
export async function evaluateAttempt(
  req: TurnRequest,
  gemini: GeminiConfig | null,
  deadline: number
): Promise<EvalOutcome> {
  const trimmed = req.input.slice(0, MAX_INPUT_LENGTH).trim();
  const stateCustom = Boolean(req.state.isCustomTopic);

  if (req.explicitShowSolution) {
    return {
      result: fallbackEvaluate("show solution", stateCustom),
      fallbackReason: null,
      modelUsed: "deterministic",
    };
  }
  if (!trimmed || detectPromptInjection(trimmed) || isPlainShowSolutionRequest(trimmed)) {
    return {
      result: fallbackEvaluate(trimmed, stateCustom),
      fallbackReason: null,
      modelUsed: "deterministic",
    };
  }

  const priorLearner = req.state.messages
    .filter((m) => m.role === "learner")
    .map((m) => m.content)
    .join("\n");
  const fullTranscript = priorLearner ? `${priorLearner}\n${trimmed}` : trimmed;
  const isCustomTopic = stateCustom || hasExplicitCustomTopic(fullTranscript);

  if (!gemini) {
    return {
      result: fallbackEvaluate(trimmed, isCustomTopic),
      fallbackReason: "provider",
      modelUsed: "fallback",
    };
  }

  if (isCustomTopic) {
    return evaluateCustomTopicWithGemini(req, trimmed, gemini, deadline);
  }

  const res = await callStructuredGemini(
    gemini,
    deadline,
    EXTRACTOR_SYSTEM_INSTRUCTION,
    buildExtractorPrompt(req.state, trimmed),
    CLAIMS_SCHEMA,
    isValidClaimsResult
  );
  if (!res.data) {
    return {
      result: fallbackEvaluate(trimmed, false),
      fallbackReason: res.sawInvalidOutput ? "invalid_output" : "provider",
      modelUsed: "fallback",
    };
  }

  const intent =
    res.data.intent === "show_solution" && trimmed.length > 120
      ? "answer"
      : res.data.intent;
  const graded = gradeClaims(res.data.claims);
  const ledger = buildVerifiedEvidenceLedger(
    graded.rubric,
    res.data.evidence,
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
      answerOnly: res.data.answerOnly,
      missingInfo: res.data.answerOnly ? "Explanation steps" : "",
      observedGap: graded.hintFocus,
      evidenceSummary:
        shownLabels.length > 0
          ? `You demonstrated: ${shownLabels.join(", ")}.`
          : "Your explanation did not yet include the required Binary Search trace steps.",
      evidenceLedger: ledger,
      isCustomTopic: false,
    },
    fallbackReason: null,
    modelUsed: res.modelUsed,
  };
}
