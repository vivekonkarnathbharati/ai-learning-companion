import { PRACTICE_WORKED_SOLUTION } from "@/core/binarySearch";
import { decideNextAction, MAX_INPUT_LENGTH } from "@/core/flow";
import type {
  ChatMessage,
  FallbackReason,
  MisconceptionType,
  SummaryData,
  TurnRequest,
  TurnResponse,
  TurnTrace,
} from "@/core/types";
import {
  composeReply,
  generateCustomWorkedSolution,
  generateSummaryDetails,
} from "./composer";
import { evaluateAttempt } from "./extractor";
import {
  type GeminiConfig,
  getGeminiConfig,
  TURN_DEADLINE_MS,
} from "./geminiClient";

export type { GeminiConfig };
export { isValidClaimsResult, isValidUniversalEvalResult } from "./validators";

function buildTurnMessages(
  priorMessages: ChatMessage[],
  sanitizedInput: string,
  explicitShowSolution: boolean,
  turnNumber: number,
  reply: string,
  action: TurnResponse["action"],
  isFallback: boolean,
  fallbackReason: FallbackReason
): ChatMessage[] {
  const now = Date.now();
  return [
    ...priorMessages,
    {
      id: `learner-${turnNumber}-${now}`,
      role: "learner",
      content: explicitShowSolution
        ? "Show Solution"
        : sanitizedInput.trim() || "(empty submission)",
      turnNumber,
    },
    {
      id: `tutor-${turnNumber}-${now}`,
      role: "tutor",
      content: reply,
      action,
      turnNumber,
      isFallback,
      fallbackReason,
    },
  ];
}

/**
 * Orchestrates a single learner turn end-to-end under a shared 22s deadline:
 * 1. Extracts learner claims via Gemini and grades deterministically.
 * 2. Runs the pure state machine (`decideNextAction`).
 * 3. Composes the action-specific response (and summary in parallel on completion).
 * 4. Returns updated state and under-the-hood trace without storing data.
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

  const isCustomTopic =
    Boolean(req.state.isCustomTopic) ||
    Boolean(evalOutcome.result.isCustomTopic);

  let composeOutcome: Awaited<ReturnType<typeof composeReply>>;
  let summaryDetails: { whyLabel: string; nextStep: string } | null = null;
  let customWorkedSolution: string | undefined;

  if (transition.status === "completed" && transition.label) {
    const transcript = [
      ...req.state.messages
        .filter((m) => m.role === "learner")
        .map((m) => m.content),
      sanitizedInput,
    ]
      .filter(Boolean)
      .join("\n");

    const needsCustomSolution =
      isCustomTopic && transition.action === "REVEAL_AND_SUMMARY";

    const [comp, sum, customSol] = await Promise.all([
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
        deadline,
        isCustomTopic
      ),
      needsCustomSolution
        ? generateCustomWorkedSolution(transcript, gemini, deadline)
        : Promise.resolve(undefined),
    ]);
    composeOutcome = comp;
    summaryDetails = sum;
    customWorkedSolution = customSol;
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

  const newMessages = buildTurnMessages(
    req.state.messages,
    sanitizedInput,
    Boolean(req.explicitShowSolution),
    transition.turnsUsed,
    composeOutcome.reply,
    transition.action,
    isFallback,
    fallbackReason
  );

  const summary: SummaryData | null =
    transition.status === "completed" && transition.label && summaryDetails
      ? {
          label: transition.label,
          explanation: summaryDetails.whyLabel,
          nextStep: summaryDetails.nextStep,
          workedSolution:
            transition.action === "REVEAL_AND_SUMMARY"
              ? isCustomTopic
                ? customWorkedSolution
                : PRACTICE_WORKED_SOLUTION
              : undefined,
          evidenceLedger: evalOutcome.result.evidenceLedger,
          isCustomTopic,
        }
      : req.state.summary;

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
      isCustomTopic,
    },
    reply: composeOutcome.reply,
    action: transition.action,
    isFallback,
    fallbackReason,
    trace,
  };
}
