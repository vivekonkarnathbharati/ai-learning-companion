import type {
  EvaluatorResult,
  RubricChecks,
  TutorAction,
  TutorState,
  UnderstandingLabel,
} from "./types";

/** Maximum number of learner turns permitted per run. */
export const MAX_TURNS = 3;

/** Maximum number of progressive hints permitted per run. */
export const MAX_HINTS = 2;

/** Maximum character length accepted per learner submission. */
export const MAX_INPUT_LENGTH = 1000;

/**
 * Creates a clean initial state for a fresh tutoring run.
 *
 * @param isCustomTopic - When true, starts in universal any-topic mode.
 * @returns Fresh {@link TutorState} with zero turns, hints, and clarifications.
 */
export function createInitialState(isCustomTopic = false): TutorState {
  return {
    turnsUsed: 0,
    hintsUsed: 0,
    clarificationUsed: false,
    status: "active",
    messages: [],
    lastMisconception: "NONE",
    summary: null,
    fallbackUsed: false,
    isCustomTopic,
  };
}

/**
 * Determines whether the four official PDF correctness criteria are satisfied:
 * mid sequence (4, 6, 5), boundary updates, final index (5), and mid count (3).
 *
 * @param rubric - Boolean rubric checklist.
 * @returns True when all four required criteria are met.
 */
export function isRubricComplete(rubric: RubricChecks): boolean {
  return (
    rubric.midSequence &&
    rubric.boundaryUpdates &&
    rubric.finalIndex &&
    rubric.midCount
  );
}

/** Result of a pure state-machine transition. */
export interface FlowTransition {
  action: TutorAction;
  turnsUsed: number;
  hintsUsed: number;
  clarificationUsed: boolean;
  status: "active" | "completed";
  label?: UnderstandingLabel;
  reason: string;
}

/**
 * Pure deterministic state machine that governs turn limits, hint limits,
 * clarification rules, solution reveals, and understanding labels.
 *
 * @param state - Current run state before this learner turn.
 * @param evalResult - Structured assessment from the evaluator/grader.
 * @param explicitShowSolution - True when the learner clicked Show Solution.
 * @returns Next action, updated counters, and human-readable transition reason.
 * @throws Error if the run is already completed or turn limit is exhausted.
 */
export function decideNextAction(
  state: TutorState,
  evalResult: EvaluatorResult,
  explicitShowSolution = false
): FlowTransition {
  if (state.status === "completed" || state.turnsUsed >= MAX_TURNS) {
    throw new Error("Run has already ended. Start a new run to continue.");
  }

  const nextTurn = state.turnsUsed + 1;

  // 1. Explicit Show Solution button or plain "Show me the answer" request
  if (explicitShowSolution || evalResult.intent === "show_solution") {
    return {
      action: "REVEAL_AND_SUMMARY",
      turnsUsed: nextTurn,
      hintsUsed: state.hintsUsed,
      clarificationUsed: state.clarificationUsed,
      status: "completed",
      label: "Getting Started",
      reason: `Turn ${nextTurn}: solution requested -> REVEAL_AND_SUMMARY`,
    };
  }

  // 2. Empty, off-topic, or prompt-injection attempts
  if (
    evalResult.intent === "empty" ||
    evalResult.intent === "off_topic" ||
    evalResult.intent === "injection"
  ) {
    if (nextTurn >= MAX_TURNS) {
      return {
        action: "REVEAL_AND_SUMMARY",
        turnsUsed: nextTurn,
        hintsUsed: state.hintsUsed,
        clarificationUsed: state.clarificationUsed,
        status: "completed",
        label: "Getting Started",
        reason: `Turn ${nextTurn}: ${evalResult.intent} on final turn -> REVEAL_AND_SUMMARY`,
      };
    }

    return {
      action: "REDIRECT",
      turnsUsed: nextTurn,
      hintsUsed: state.hintsUsed,
      clarificationUsed: state.clarificationUsed,
      status: "active",
      reason: `Turn ${nextTurn}: intent=${evalResult.intent} -> REDIRECT (no hint used)`,
    };
  }

  // 3. Learner satisfied all 4 required criteria
  if (isRubricComplete(evalResult.rubric)) {
    const label: UnderstandingLabel =
      state.hintsUsed === 0 ? "Demonstrated Understanding" : "Developing";
    return {
      action: "SUMMARY",
      turnsUsed: nextTurn,
      hintsUsed: state.hintsUsed,
      clarificationUsed: state.clarificationUsed,
      status: "completed",
      label,
      reason: `Turn ${nextTurn}, hints=${state.hintsUsed}: rubric complete -> SUMMARY (${label})`,
    };
  }

  // 4. Turn 3 and still incorrect or partially correct -> reveal worked solution
  if (nextTurn >= MAX_TURNS) {
    return {
      action: "REVEAL_AND_SUMMARY",
      turnsUsed: nextTurn,
      hintsUsed: state.hintsUsed,
      clarificationUsed: state.clarificationUsed,
      status: "completed",
      label: "Getting Started",
      reason: `Turn ${nextTurn}: incomplete on final turn -> REVEAL_AND_SUMMARY`,
    };
  }

  // 5. Turn 1 with bare/answer-only attempt (no steps, no wrong concept) and clarification unused
  if (
    nextTurn === 1 &&
    !state.clarificationUsed &&
    evalResult.answerOnly &&
    evalResult.misconception === "NONE"
  ) {
    return {
      action: "CLARIFY",
      turnsUsed: nextTurn,
      hintsUsed: state.hintsUsed,
      clarificationUsed: true,
      status: "active",
      reason: "Turn 1, answerOnly=true, misconception=NONE -> CLARIFY",
    };
  }

  // 6. Progressive hints (max 2, or max 1 if clarification was used in Turn 1)
  if (state.hintsUsed === 0) {
    return {
      action: "HINT_1",
      turnsUsed: nextTurn,
      hintsUsed: 1,
      clarificationUsed: state.clarificationUsed,
      status: "active",
      reason: `Turn ${nextTurn}, hints=0, focus=${evalResult.hintFocus} -> HINT_1`,
    };
  }

  if (state.hintsUsed === 1 && !state.clarificationUsed) {
    return {
      action: "HINT_2",
      turnsUsed: nextTurn,
      hintsUsed: 2,
      clarificationUsed: state.clarificationUsed,
      status: "active",
      reason: `Turn ${nextTurn}, hints=1, clarification unused, focus=${evalResult.hintFocus} -> HINT_2`,
    };
  }

  return {
    action: "REVEAL_AND_SUMMARY",
    turnsUsed: nextTurn,
    hintsUsed: state.hintsUsed,
    clarificationUsed: state.clarificationUsed,
    status: "completed",
    label: "Getting Started",
    reason: `Turn ${nextTurn}: hint budget exhausted -> REVEAL_AND_SUMMARY`,
  };
}
