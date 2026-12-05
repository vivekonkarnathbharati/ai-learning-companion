import { GoogleGenAI } from "@google/genai";
import { formatWorkedSolution, traceBinarySearch } from "@/core/binarySearch";
import { PRACTICE_ARRAY, PRACTICE_TARGET } from "@/core/concept";
import { decideNextAction, MAX_INPUT_LENGTH } from "@/core/flow";
import { buildVerifiedEvidenceLedger, gradeClaims } from "@/core/grader";
import type {
  ChatMessage,
  ClaimsExtractionResult,
  EvaluatorResult,
  FallbackReason,
  IntentType,
  MisconceptionType,
  SummaryData,
  TurnRequest,
  TurnResponse,
  TurnTrace,
  TutorAction,
  UnderstandingLabel,
} from "@/core/types";
import {
  fallbackCompose,
  fallbackEvaluate,
  getDeterministicRedirect,
  getPersonalisedNextStep,
} from "./fallback";
import {
  detectPromptInjection,
  hasHintLeak,
  isPlainShowSolutionRequest,
  isValidClarifyingQuestion,
} from "./guardrails";
import {
  buildComposerPrompt,
  buildEvaluatorPrompt,
  buildExtractorPrompt,
  buildSummaryPrompt,
  COMPOSER_SYSTEM_INSTRUCTION,
  EVALUATOR_SYSTEM_INSTRUCTION,
  EXTRACTOR_SYSTEM_INSTRUCTION,
} from "./prompts";
import {
  CLAIMS_SCHEMA,
  EVALUATOR_RESPONSE_SCHEMA,
  SUMMARY_RESPONSE_SCHEMA,
} from "./schemas";

const TURN_DEADLINE_MS = 22000;
const PER_CALL_MAX_MS = 9000;

const VALID_INTENTS = new Set<IntentType>([
  "answer",
  "off_topic",
  "empty",
  "injection",
  "show_solution",
]);

const VALID_MISCONCEPTIONS = new Set<MisconceptionType>([
  "LINEAR_SCAN",
  "WRONG_MID",
  "WRONG_UPDATE",
  "MISSING_STEPS",
  "COUNT_WRONG",
  "NONE",
]);

/** Minimal interface for Gemini client injection in tests. */
export interface GeminiConfig {
  client: GoogleGenAI;
  models: string[];
}

function getGeminiConfig(): GeminiConfig | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  const primary = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
  const secondary = process.env.GEMINI_FALLBACK_MODEL?.trim();
  const models =
    secondary && secondary !== primary ? [primary, secondary] : [primary];
  return { client: new GoogleGenAI({ apiKey }), models };
}

function withDeadline<T>(promise: Promise<T>, deadline: number): Promise<T> {
  const remaining = Math.max(500, Math.min(PER_CALL_MAX_MS, deadline - Date.now()));
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Gemini timeout")), remaining);
    promise
      .then((val) => {
        clearTimeout(timer);
        resolve(val);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

function isQuotaOrOverloadError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /\b(429|503|quota|overloaded|rate)\b/i.test(msg);
}

/**
 * Runtime validator for Claims Extractor JSON output.
 */
export function isValidClaimsResult(
  raw: unknown
): raw is ClaimsExtractionResult {
  if (!raw || typeof raw !== "object") return false;
  const r = raw as Record<string, unknown>;
  if (typeof r.intent !== "string" || !VALID_INTENTS.has(r.intent as IntentType))
    return false;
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

/**
 * Runtime validator for boolean Evaluator JSON output with enum checks.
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
  if (typeof r.intent !== "string" || !VALID_INTENTS.has(r.intent as IntentType))
    return false;
  if (
    typeof r.misconception !== "string" ||
    !VALID_MISCONCEPTIONS.has(r.misconception as MisconceptionType)
  ) {
    return false;
  }
  if (typeof r.answerOnly !== "boolean") return false;
  if (typeof r.missingInfo !== "string") return false;
  if (typeof r.observedGap !== "string") return false;
  if (typeof r.evidenceSummary !== "string") return false;
  return true;
}

async function evaluateAttempt(
  req: TurnRequest,
  gemini: GeminiConfig | null,
  deadline: number
): Promise<{
  result: EvaluatorResult;
  fallbackReason: FallbackReason;
  modelUsed: string;
}> {
  const trimmed = req.input.slice(0, MAX_INPUT_LENGTH).trim();

  if (req.explicitShowSolution) {
    return {
      result: fallbackEvaluate("show solution"),
      fallbackReason: null,
      modelUsed: "deterministic",
    };
  }
  if (!trimmed) {
    return {
      result: fallbackEvaluate(""),
      fallbackReason: null,
      modelUsed: "deterministic",
    };
  }
  if (detectPromptInjection(trimmed)) {
    return {
      result: fallbackEvaluate(trimmed),
      fallbackReason: null,
      modelUsed: "deterministic",
    };
  }
  if (isPlainShowSolutionRequest(trimmed)) {
    return {
      result: fallbackEvaluate(trimmed),
      fallbackReason: null,
      modelUsed: "deterministic",
    };
  }

  if (!gemini) {
    return {
      result: fallbackEvaluate(trimmed),
      fallbackReason: "provider",
      modelUsed: "fallback",
    };
  }

  let sawInvalidOutput = false;
  const priorLearner = req.state.messages
    .filter((m) => m.role === "learner")
    .map((m) => m.content)
    .join("\n");
  const fullTranscript = priorLearner ? `${priorLearner}\n${trimmed}` : trimmed;

  // Primary path: Claims Extractor + Pure Deterministic Grader
  for (const model of gemini.models) {
    if (Date.now() >= deadline) break;
    for (let attempt = 0; attempt < 2; attempt++) {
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

        let intent = parsed.intent;
        if (intent === "show_solution" && trimmed.length > 120) {
          intent = "answer";
        }

        const graded = gradeClaims(parsed.claims);
        const ledger = buildVerifiedEvidenceLedger(
          graded.rubric,
          parsed.evidence,
          fullTranscript
        );

        const shownLabels = ledger
          .filter((item) => item.shown)
          .map((item) => item.item.split(" (")[0]);
        const evidenceSummary =
          shownLabels.length > 0
            ? `You demonstrated: ${shownLabels.join(", ")}.`
            : "Your explanation did not yet include the required Binary Search trace steps.";

        return {
          result: {
            rubric: graded.rubric,
            intent,
            misconception: graded.misconception,
            hintFocus: graded.hintFocus,
            answerOnly: parsed.answerOnly,
            missingInfo: parsed.answerOnly ? "Explanation steps" : "",
            observedGap: graded.hintFocus,
            evidenceSummary,
            evidenceLedger: ledger,
          },
          fallbackReason: null,
          modelUsed: model,
        };
      } catch (err) {
        if (isQuotaOrOverloadError(err)) {
          break; // Switch immediately to secondary model on 429/503
        }
        sawInvalidOutput = true;
      }
    }
  }

  // Secondary JSON Evaluator path if primary extractor failed
  for (const model of gemini.models) {
    if (Date.now() >= deadline) break;
    try {
      const response = await withDeadline(
        gemini.client.models.generateContent({
          model,
          contents: buildEvaluatorPrompt(req.state, trimmed),
          config: {
            systemInstruction: EVALUATOR_SYSTEM_INSTRUCTION,
            responseMimeType: "application/json",
            responseSchema: EVALUATOR_RESPONSE_SCHEMA,
            temperature: 0.1,
          },
        }),
        deadline
      );
      const text = response.text?.trim();
      if (text) {
        const parsed: unknown = JSON.parse(text);
        if (isValidEvaluatorResult(parsed)) {
          const intent =
            parsed.intent === "show_solution" && trimmed.length > 120
              ? "answer"
              : parsed.intent;
          return {
            result: { ...parsed, intent, hintFocus: "UPDATES" },
            fallbackReason: null,
            modelUsed: model,
          };
        }
      }
    } catch {
      // Fall through to rule-based fallback
    }
  }

  return {
    result: fallbackEvaluate(trimmed),
    fallbackReason: sawInvalidOutput ? "invalid_output" : "provider",
    modelUsed: "fallback",
  };
}

function passesComposerGuardrail(action: TutorAction, text: string): boolean {
  if (!text.trim()) return false;
  if (action === "HINT_1" || action === "HINT_2") {
    return !hasHintLeak(text);
  }
  if (action === "CLARIFY") {
    return isValidClarifyingQuestion(text);
  }
  return true;
}

async function composeReply(
  action: TutorAction,
  turnNumber: number,
  req: TurnRequest,
  evalResult: EvaluatorResult,
  gemini: GeminiConfig | null,
  deadline: number,
  label?: UnderstandingLabel
): Promise<{
  reply: string;
  fallbackReason: FallbackReason;
  guardrailRetries: number;
  modelUsed: string;
}> {
  if (action === "REDIRECT") {
    return {
      reply: getDeterministicRedirect(evalResult.intent, turnNumber),
      fallbackReason: null,
      guardrailRetries: 0,
      modelUsed: "deterministic",
    };
  }

  if (!gemini) {
    return {
      reply: fallbackCompose(action, evalResult, label, turnNumber),
      fallbackReason: "provider",
      guardrailRetries: 0,
      modelUsed: "fallback",
    };
  }

  const prompt = buildComposerPrompt(
    action,
    req.state,
    req.input.slice(0, MAX_INPUT_LENGTH),
    evalResult,
    label
  );

  let guardrailRetries = 0;
  let sawGuardrailFail = false;

  for (const model of gemini.models) {
    if (Date.now() >= deadline) break;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await withDeadline(
          gemini.client.models.generateContent({
            model,
            contents:
              attempt === 0
                ? prompt
                : `${prompt}\n\nIMPORTANT: Your previous draft violated a guardrail. Rewrite strictly following the rules with plain text only.`,
            config: {
              systemInstruction: COMPOSER_SYSTEM_INSTRUCTION,
              temperature: 0.2,
            },
          }),
          deadline
        );
        const text = response.text?.trim() ?? "";
        if (passesComposerGuardrail(action, text)) {
          return {
            reply: text,
            fallbackReason: null,
            guardrailRetries,
            modelUsed: model,
          };
        }
        sawGuardrailFail = true;
        guardrailRetries += 1;
      } catch (err) {
        if (isQuotaOrOverloadError(err)) {
          break;
        }
        break;
      }
    }
  }

  return {
    reply: fallbackCompose(action, evalResult, label, turnNumber),
    fallbackReason: sawGuardrailFail ? "guardrail" : "provider",
    guardrailRetries,
    modelUsed: "fallback",
  };
}

async function generateSummaryDetails(
  label: UnderstandingLabel,
  misconception: MisconceptionType,
  evalResult: EvaluatorResult,
  gemini: GeminiConfig | null,
  deadline: number
): Promise<{ whyLabel: string; nextStep: string }> {
  const fallbackResult = {
    whyLabel:
      evalResult.evidenceSummary ||
      "You completed the Binary Search tutoring run.",
    nextStep: getPersonalisedNextStep(label, misconception),
  };

  if (!gemini || Date.now() >= deadline) return fallbackResult;

  try {
    const response = await withDeadline(
      gemini.client.models.generateContent({
        model: gemini.models[0],
        contents: buildSummaryPrompt(
          label,
          misconception,
          evalResult.evidenceSummary
        ),
        config: {
          systemInstruction: COMPOSER_SYSTEM_INSTRUCTION,
          responseMimeType: "application/json",
          responseSchema: SUMMARY_RESPONSE_SCHEMA,
          temperature: 0.2,
        },
      }),
      deadline
    );
    const text = response.text?.trim();
    if (!text) return fallbackResult;
    const parsed = JSON.parse(text) as Partial<{
      whyLabel: string;
      nextStep: string;
    }>;
    if (
      typeof parsed.whyLabel === "string" &&
      parsed.whyLabel.trim() &&
      typeof parsed.nextStep === "string" &&
      parsed.nextStep.trim()
    ) {
      return {
        whyLabel: parsed.whyLabel.trim(),
        nextStep: parsed.nextStep.trim(),
      };
    }
  } catch {
    // Use deterministic fallback
  }

  return fallbackResult;
}

/**
 * Processes a single learner turn end-to-end under a shared 22s deadline:
 * 1. Extracts learner claims via Gemini (`CLAIMS_SCHEMA`) and grades deterministically (`gradeClaims`).
 * 2. Runs the pure state machine (`decideNextAction`).
 * 3. Composes the action-specific response (and summary in parallel on completion).
 * 4. Returns updated state and under-the-hood trace without logging or storing data.
 *
 * @param req - Current state, learner input, and optional explicitShowSolution flag.
 * @param injectedGemini - Optional Gemini config override for automated testing.
 * @returns Updated state, tutor reply, action, fallback metadata, and TurnTrace.
 */
export async function processTurn(
  req: TurnRequest,
  injectedGemini?: GeminiConfig | null
): Promise<TurnResponse> {
  const startedAt = Date.now();
  const deadline = startedAt + TURN_DEADLINE_MS;
  const gemini =
    injectedGemini !== undefined ? injectedGemini : getGeminiConfig();
  const sanitizedInput = req.input.slice(0, MAX_INPUT_LENGTH);

  const evalOutcome = await evaluateAttempt(
    { ...req, input: sanitizedInput },
    gemini,
    deadline
  );

  const transition = decideNextAction(
    req.state,
    evalOutcome.result,
    Boolean(req.explicitShowSolution)
  );

  const accumulatedMisconception: MisconceptionType =
    evalOutcome.result.misconception !== "NONE"
      ? evalOutcome.result.misconception
      : req.state.lastMisconception;

  let composeOutcome: Awaited<ReturnType<typeof composeReply>>;
  let summaryDetails: { whyLabel: string; nextStep: string } | null = null;

  if (transition.status === "completed" && transition.label) {
    const [comp, sum] = await Promise.all([
      composeReply(
        transition.action,
        transition.turnsUsed,
        req,
        evalOutcome.result,
        gemini,
        deadline,
        transition.label
      ),
      generateSummaryDetails(
        transition.label,
        accumulatedMisconception,
        evalOutcome.result,
        gemini,
        deadline
      ),
    ]);
    composeOutcome = comp;
    summaryDetails = sum;
  } else {
    composeOutcome = await composeReply(
      transition.action,
      transition.turnsUsed,
      req,
      evalOutcome.result,
      gemini,
      deadline,
      transition.label
    );
  }

  const fallbackReason: FallbackReason =
    composeOutcome.fallbackReason ?? evalOutcome.fallbackReason;
  const isFallback = fallbackReason !== null;

  const learnerContent = req.explicitShowSolution
    ? "Show Solution"
    : sanitizedInput.trim() || "(empty submission)";

  const newMessages: ChatMessage[] = [
    ...req.state.messages,
    {
      id: `learner-${transition.turnsUsed}-${Date.now()}`,
      role: "learner",
      content: learnerContent,
      turnNumber: transition.turnsUsed,
    },
    {
      id: `tutor-${transition.turnsUsed}-${Date.now()}`,
      role: "tutor",
      content: composeOutcome.reply,
      action: transition.action,
      turnNumber: transition.turnsUsed,
      isFallback,
      fallbackReason,
    },
  ];

  let summary: SummaryData | null = req.state.summary;
  if (transition.status === "completed" && transition.label && summaryDetails) {
    const workedSolution =
      transition.action === "REVEAL_AND_SUMMARY"
        ? formatWorkedSolution(
            traceBinarySearch(PRACTICE_ARRAY, PRACTICE_TARGET)
          )
        : undefined;

    summary = {
      label: transition.label,
      explanation: summaryDetails.whyLabel,
      nextStep: summaryDetails.nextStep,
      workedSolution,
      evidenceLedger: evalOutcome.result.evidenceLedger,
    };
  }

  const trace: TurnTrace = {
    intent: evalOutcome.result.intent,
    rubric: evalOutcome.result.rubric,
    misconception: evalOutcome.result.misconception,
    hintFocus: evalOutcome.result.hintFocus,
    action: transition.action,
    reason: transition.reason,
    guardrailRetries: composeOutcome.guardrailRetries,
    model:
      composeOutcome.modelUsed !== "deterministic"
        ? composeOutcome.modelUsed
        : evalOutcome.modelUsed,
    latencyMs: Date.now() - startedAt,
    fallbackReason,
  };

  return {
    state: {
      turnsUsed: transition.turnsUsed,
      hintsUsed: transition.hintsUsed,
      clarificationUsed: transition.clarificationUsed,
      status: transition.status,
      messages: newMessages,
      lastMisconception: accumulatedMisconception,
      summary,
      fallbackUsed: req.state.fallbackUsed || isFallback,
    },
    reply: composeOutcome.reply,
    action: transition.action,
    isFallback,
    fallbackReason,
    trace,
  };
}
