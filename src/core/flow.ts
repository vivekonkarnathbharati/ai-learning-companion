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

function completeTransition(
  action: "SUMMARY" | "REVEAL_AND_SUMMARY",
  state: TutorState,
  turnsUsed: number,
  label: UnderstandingLabel,
  reason: string
): FlowTransition {
  return {
    action,
    turnsUsed,
    hintsUsed: state.hintsUsed,
    clarificationUsed: state.clarificationUsed,
    status: "completed",
    label,
    reason,
  };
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

  if (explicitShowSolution || evalResult.intent === "show_solution") {
    return completeTransition(
      "REVEAL_AND_SUMMARY",
      state,
      nextTurn,
      "Getting Started",
      `Turn ${nextTurn}: solution requested -> REVEAL_AND_SUMMARY`
    );
  }

  const isNonAnswer =
    evalResult.intent === "empty" ||
    evalResult.intent === "off_topic" ||
    evalResult.intent === "injection";
  if (isNonAnswer) {
    if (nextTurn >= MAX_TURNS) {
      return completeTransition(
        "REVEAL_AND_SUMMARY",
        state,
        nextTurn,
        "Getting Started",
        `Turn ${nextTurn}: ${evalResult.intent} on final turn -> REVEAL_AND_SUMMARY`
      );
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

  if (isRubricComplete(evalResult.rubric)) {
    const label: UnderstandingLabel =
      state.hintsUsed === 0 ? "Demonstrated Understanding" : "Developing";
    return completeTransition(
      "SUMMARY",
      state,
      nextTurn,
      label,
      `Turn ${nextTurn}, hints=${state.hintsUsed}: rubric complete -> SUMMARY (${label})`
    );
  }

  if (nextTurn >= MAX_TURNS) {
    return completeTransition(
      "REVEAL_AND_SUMMARY",
      state,
      nextTurn,
      "Getting Started",
      `Turn ${nextTurn}: incomplete on final turn -> REVEAL_AND_SUMMARY`
    );
  }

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

  if (state.hintsUsed === 0 || (state.hintsUsed === 1 && !state.clarificationUsed)) {
    const nextHint = state.hintsUsed === 0 ? 1 : 2;
    const action: TutorAction = nextHint === 1 ? "HINT_1" : "HINT_2";
    return {
      action,
      turnsUsed: nextTurn,
      hintsUsed: nextHint,
      clarificationUsed: state.clarificationUsed,
      status: "active",
      reason: `Turn ${nextTurn}, hints=${state.hintsUsed}, focus=${evalResult.hintFocus} -> ${action}`,
    };
  }

  return completeTransition(
    "REVEAL_AND_SUMMARY",
    state,
    nextTurn,
    "Getting Started",
    `Turn ${nextTurn}: hint budget exhausted -> REVEAL_AND_SUMMARY`
  );
}
