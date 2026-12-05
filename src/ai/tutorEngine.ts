import { GoogleGenAI } from "@google/genai";
import { formatWorkedSolution, traceBinarySearch } from "@/core/binarySearch";
import { PRACTICE_ARRAY, PRACTICE_TARGET } from "@/core/concept";
import { decideNextAction, MAX_INPUT_LENGTH } from "@/core/flow";
import type {
  ChatMessage,
  EvaluatorResult,
  MisconceptionType,
  SummaryData,
  TurnRequest,
  TurnResponse,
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
  buildSummaryPrompt,
  COMPOSER_SYSTEM_INSTRUCTION,
  EVALUATOR_SYSTEM_INSTRUCTION,
} from "./prompts";
import { EVALUATOR_RESPONSE_SCHEMA, SUMMARY_RESPONSE_SCHEMA } from "./schemas";

const GEMINI_TIMEOUT_MS = 12000;

/** Minimal interface for Gemini client injection in tests. */
export interface GeminiConfig {
  client: GoogleGenAI;
  models: string[];
}

function getGeminiConfig(): GeminiConfig | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return null;
  }
  const primary = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
  const secondary = process.env.GEMINI_FALLBACK_MODEL?.trim();
  const models = secondary && secondary !== primary ? [primary, secondary] : [primary];
  return { client: new GoogleGenAI({ apiKey }), models };
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Gemini timeout")), ms);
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

/**
 * Runtime validator for Evaluator JSON output so malformed model responses
 * never crash the state machine.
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
  if (typeof r.intent !== "string") return false;
  if (typeof r.misconception !== "string") return false;
  if (typeof r.answerOnly !== "boolean") return false;
  if (typeof r.missingInfo !== "string") return false;
  if (typeof r.observedGap !== "string") return false;
  if (typeof r.evidenceSummary !== "string") return false;
  return true;
}

async function evaluateAttempt(
  req: TurnRequest,
  gemini: GeminiConfig | null
): Promise<{ result: EvaluatorResult; isFallback: boolean }> {
  const trimmed = req.input.slice(0, MAX_INPUT_LENGTH).trim();

  if (req.explicitShowSolution) {
    return { result: fallbackEvaluate("show solution"), isFallback: false };
  }
  if (!trimmed) {
    return { result: fallbackEvaluate(""), isFallback: false };
  }
  if (detectPromptInjection(trimmed)) {
    return { result: fallbackEvaluate(trimmed), isFallback: false };
  }
  if (isPlainShowSolutionRequest(trimmed)) {
    return { result: fallbackEvaluate(trimmed), isFallback: false };
  }

  if (!gemini) {
    return { result: fallbackEvaluate(trimmed), isFallback: true };
  }

  for (const model of gemini.models) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await withTimeout(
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
          GEMINI_TIMEOUT_MS
        );

        const text = response.text?.trim();
        if (!text) continue;
        const parsed: unknown = JSON.parse(text);
        if (!isValidEvaluatorResult(parsed)) continue;

        let result = parsed;
        // Post-evaluator veto: model alone can never authorise a reveal on suspicious input
        if (
          result.intent === "show_solution" &&
          (detectPromptInjection(trimmed) || trimmed.length > 160)
        ) {
          result = { ...result, intent: "injection" };
        }
        return { result, isFallback: false };
      } catch {
        // Try next attempt or fallback model
      }
    }
  }

  return { result: fallbackEvaluate(trimmed), isFallback: true };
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
  req: TurnRequest,
  evalResult: EvaluatorResult,
  gemini: GeminiConfig | null,
  label?: UnderstandingLabel
): Promise<{ reply: string; isFallback: boolean }> {
  // Redirects are deterministic templates so they never accidentally leak a clue
  if (action === "REDIRECT") {
    return {
      reply: getDeterministicRedirect(evalResult.intent),
      isFallback: false,
    };
  }

  if (!gemini) {
    return {
      reply: fallbackCompose(action, evalResult, label),
      isFallback: true,
    };
  }

  const prompt = buildComposerPrompt(
    action,
    req.state,
    req.input.slice(0, MAX_INPUT_LENGTH),
    evalResult,
    label
  );

  for (const model of gemini.models) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await withTimeout(
          gemini.client.models.generateContent({
            model,
            contents:
              attempt === 0
                ? prompt
                : `${prompt}\n\nIMPORTANT: Your previous draft violated a guardrail (leaked final indices/counts or included digits in a clarifying question). Rewrite strictly following the rules.`,
            config: {
              systemInstruction: COMPOSER_SYSTEM_INSTRUCTION,
              temperature: 0.2,
            },
          }),
          GEMINI_TIMEOUT_MS
        );
        const text = response.text?.trim() ?? "";
        if (passesComposerGuardrail(action, text)) {
          return { reply: text, isFallback: false };
        }
      } catch {
        break;
      }
    }
  }

  return {
    reply: fallbackCompose(action, evalResult, label),
    isFallback: true,
  };
}

async function generateSummaryDetails(
  label: UnderstandingLabel,
  misconception: MisconceptionType,
  evalResult: EvaluatorResult,
  gemini: GeminiConfig | null
): Promise<{ whyLabel: string; nextStep: string }> {
  const fallbackResult = {
    whyLabel:
      evalResult.evidenceSummary ||
      "You completed the Binary Search tutoring run.",
    nextStep: getPersonalisedNextStep(label, misconception),
  };

  if (!gemini) return fallbackResult;

  try {
    const response = await withTimeout(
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
      GEMINI_TIMEOUT_MS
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
 * Processes a single learner turn end-to-end:
 * 1. Evaluates the attempt (Gemini JSON schema + deterministic pre-filters & veto).
 * 2. Runs the pure state machine (`decideNextAction`).
 * 3. Composes the action-specific response with guardrail verification.
 * 4. Returns updated state without logging or persisting personal data.
 *
 * @param req - Current state, learner input, and optional explicitShowSolution flag.
 * @param injectedGemini - Optional Gemini config override for automated testing.
 * @returns Updated state, tutor reply, chosen action, and fallback indicator.
 */
export async function processTurn(
  req: TurnRequest,
  injectedGemini?: GeminiConfig | null
): Promise<TurnResponse> {
  const gemini =
    injectedGemini !== undefined ? injectedGemini : getGeminiConfig();
  const sanitizedInput = req.input.slice(0, MAX_INPUT_LENGTH);

  const evalOutcome = await evaluateAttempt(
    { ...req, input: sanitizedInput },
    gemini
  );

  const transition = decideNextAction(
    req.state,
    evalOutcome.result,
    Boolean(req.explicitShowSolution)
  );

  const composeOutcome = await composeReply(
    transition.action,
    req,
    evalOutcome.result,
    gemini,
    transition.label
  );

  const isFallback = evalOutcome.isFallback || composeOutcome.isFallback;

  // Preserve earlier non-NONE misconception if final turn was Show Solution / off-topic
  const accumulatedMisconception: MisconceptionType =
    evalOutcome.result.misconception !== "NONE"
      ? evalOutcome.result.misconception
      : req.state.lastMisconception;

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
    },
  ];

  let summary: SummaryData | null = req.state.summary;
  if (transition.status === "completed" && transition.label) {
    const workedSolution =
      transition.action === "REVEAL_AND_SUMMARY"
        ? formatWorkedSolution(
            traceBinarySearch(PRACTICE_ARRAY, PRACTICE_TARGET)
          )
        : undefined;

    const details = await generateSummaryDetails(
      transition.label,
      accumulatedMisconception,
      evalOutcome.result,
      gemini
    );

    summary = {
      label: transition.label,
      explanation: details.whyLabel,
      nextStep: details.nextStep,
      workedSolution,
    };
  }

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
  };
}
