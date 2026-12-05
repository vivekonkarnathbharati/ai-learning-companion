import { MAX_INPUT_LENGTH } from "@/core/flow";
import type {
  EvaluatorResult,
  FallbackReason,
  MisconceptionType,
  TurnRequest,
  TutorAction,
  UnderstandingLabel,
} from "@/core/types";
import {
  fallbackCompose,
  getDeterministicRedirect,
  getPersonalisedNextStep,
} from "./fallback";
import {
  type GeminiConfig,
  isQuotaOrOverloadError,
  withDeadline,
} from "./geminiClient";
import { hasCodeLeak, hasHintLeak, isValidClarifyingQuestion } from "./guardrails";
import {
  buildComposerPrompt,
  buildCustomWorkedSolutionPrompt,
  buildSummaryPrompt,
  COMPOSER_SYSTEM_INSTRUCTION,
} from "./prompts";
import { SUMMARY_RESPONSE_SCHEMA } from "./schemas";

/** Result returned by {@link composeReply}. */
export interface ComposeOutcome {
  reply: string;
  fallbackReason: FallbackReason;
  guardrailRetries: number;
  modelUsed: string;
}

function passesComposerGuardrail(
  action: TutorAction,
  text: string,
  isCustomTopic = false
): boolean {
  if (!text.trim()) return false;
  if (action === "HINT_1" || action === "HINT_2") {
    return isCustomTopic ? !hasCodeLeak(text) : !hasHintLeak(text);
  }
  if (action === "CLARIFY") return isValidClarifyingQuestion(text);
  return true;
}

/**
 * Generates an action-scoped plain-text tutor reply protected by hint-leak
 * and clue-free clarification guardrails.
 */
export async function composeReply(
  action: TutorAction,
  turnNumber: number,
  req: TurnRequest,
  evalResult: EvaluatorResult,
  gemini: GeminiConfig | null,
  deadline: number,
  label?: UnderstandingLabel
): Promise<ComposeOutcome> {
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
        if (passesComposerGuardrail(action, text, Boolean(evalResult.isCustomTopic))) {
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
        if (isQuotaOrOverloadError(err)) break;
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

/**
 * Generates personalised `{ whyLabel, nextStep }` metadata for the SummaryCard.
 */
export async function generateSummaryDetails(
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
 * Generates a worked solution for a custom learner-specified topic on reveal.
 */
export async function generateCustomWorkedSolution(
  transcript: string,
  gemini: GeminiConfig | null,
  deadline: number
): Promise<string> {
  if (!gemini || Date.now() >= deadline) {
    return "Break the problem into clear input, processing, and output steps, then implement each step cleanly in your chosen language.";
  }
  try {
    const response = await withDeadline(
      gemini.client.models.generateContent({
        model: gemini.models[0],
        contents: buildCustomWorkedSolutionPrompt(transcript),
        config: { temperature: 0.2 },
      }),
      deadline
    );
    const text = response.text?.trim();
    if (text) return text;
  } catch {
    // Fallback below
  }
  return "Break the problem into clear input, processing, and output steps, then implement each step cleanly in your chosen language.";
}
