import { GoogleGenAI } from "@google/genai";
import { formatWorkedSolution, traceBinarySearch } from "@/core/binarySearch";
import { PRACTICE_ARRAY, PRACTICE_TARGET } from "@/core/concept";
import { decideNextAction, MAX_INPUT_LENGTH } from "@/core/flow";
import type {
  ChatMessage,
  EvaluatorResult,
  SummaryData,
  TurnRequest,
  TurnResponse,
  TutorAction,
  UnderstandingLabel,
} from "@/core/types";
import { fallbackCompose, fallbackEvaluate } from "./fallback";
import {
  detectPromptInjection,
  hasHintLeak,
  isPlainShowSolutionRequest,
  isValidClarifyingQuestion,
} from "./guardrails";
import {
  buildComposerPrompt,
  buildEvaluatorPrompt,
  COMPOSER_SYSTEM_INSTRUCTION,
  EVALUATOR_SYSTEM_INSTRUCTION,
} from "./prompts";
import { EVALUATOR_RESPONSE_SCHEMA } from "./schemas";

function getGeminiClient(): { client: GoogleGenAI; model: string } | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return null;
  }
  const model = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
  return { client: new GoogleGenAI({ apiKey }), model };
}

async function evaluateWithGemini(
  req: TurnRequest
): Promise<{ result: EvaluatorResult; isFallback: boolean }> {
  const trimmed = req.input.slice(0, MAX_INPUT_LENGTH).trim();

  // Deterministic pre-filters before calling LLM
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

  const gemini = getGeminiClient();
  if (!gemini) {
    return { result: fallbackEvaluate(trimmed), isFallback: true };
  }

  try {
    const response = await gemini.client.models.generateContent({
      model: gemini.model,
      contents: buildEvaluatorPrompt(req.state, trimmed),
      config: {
        systemInstruction: EVALUATOR_SYSTEM_INSTRUCTION,
        responseMimeType: "application/json",
        responseSchema: EVALUATOR_RESPONSE_SCHEMA,
        temperature: 0.1,
      },
    });

    const text = response.text?.trim();
    if (!text) {
      throw new Error("Empty evaluator response");
    }
    const parsed = JSON.parse(text) as EvaluatorResult;
    return { result: parsed, isFallback: false };
  } catch {
    return { result: fallbackEvaluate(trimmed), isFallback: true };
  }
}

function passesComposerGuardrail(action: TutorAction, text: string): boolean {
  if (!text.trim()) {
    return false;
  }
  if (action === "HINT_1" || action === "HINT_2") {
    return !hasHintLeak(text);
  }
  if (action === "CLARIFY") {
    return isValidClarifyingQuestion(text);
  }
  return true;
}

async function composeWithGemini(
  action: TutorAction,
  req: TurnRequest,
  evalResult: EvaluatorResult,
  label?: UnderstandingLabel
): Promise<{ reply: string; isFallback: boolean }> {
  const gemini = getGeminiClient();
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

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await gemini.client.models.generateContent({
        model: gemini.model,
        contents:
          attempt === 0
            ? prompt
            : `${prompt}\n\nIMPORTANT: Your previous draft violated a guardrail (leaked final indices/counts or included digits in a clarifying question). Rewrite strictly following the rules.`,
        config: {
          systemInstruction: COMPOSER_SYSTEM_INSTRUCTION,
          temperature: 0.2,
        },
      });
      const text = response.text?.trim() ?? "";
      if (passesComposerGuardrail(action, text)) {
        return { reply: text, isFallback: false };
      }
    } catch {
      break;
    }
  }

  return {
    reply: fallbackCompose(action, evalResult, label),
    isFallback: true,
  };
}

/**
 * Processes a single learner turn end-to-end:
 * 1. Evaluates the attempt (Gemini JSON schema + deterministic pre-filters).
 * 2. Runs the pure state machine (`decideNextAction`).
 * 3. Composes the action-specific response with guardrail verification.
 * 4. Returns updated state without logging or persisting personal data.
 *
 * @param req - Current state, learner input, and optional explicitShowSolution flag.
 * @returns Updated state, tutor reply, chosen action, and fallback indicator.
 */
export async function processTurn(req: TurnRequest): Promise<TurnResponse> {
  const sanitizedInput = req.input.slice(0, MAX_INPUT_LENGTH);
  const evalOutcome = await evaluateWithGemini({
    ...req,
    input: sanitizedInput,
  });

  const transition = decideNextAction(
    req.state,
    evalOutcome.result,
    Boolean(req.explicitShowSolution)
  );

  const composeOutcome = await composeWithGemini(
    transition.action,
    req,
    evalOutcome.result,
    transition.label
  );

  const isFallback = evalOutcome.isFallback || composeOutcome.isFallback;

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

    summary = {
      label: transition.label,
      explanation:
        evalOutcome.result.evidenceSummary ||
        "Assessment completed based on your responses in this run.",
      nextStep:
        transition.label === "Demonstrated Understanding"
          ? "Try tracing Binary Search on the same array for a target that is not present (such as 20) to verify how low > high terminates."
          : "Practice computing mid = floor((low + high) / 2) and updating low = mid + 1 or high = mid - 1 step-by-step.",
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
      lastMisconception: evalOutcome.result.misconception,
      summary,
      fallbackUsed: req.state.fallbackUsed || isFallback,
    },
    reply: composeOutcome.reply,
    action: transition.action,
    isFallback,
  };
}
