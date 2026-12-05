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
 * @returns Fresh {@link TutorState} with zero turns, hints, and clarifications.
 */
export function createInitialState(): TutorState {
  return {
    turnsUsed: 0,
    hintsUsed: 0,
    clarificationUsed: false,
    status: "active",
    messages: [],
    lastMisconception: "NONE",
    summary: null,
    fallbackUsed: false,
  };
}

/**
 * Determines whether all five Binary Search rubric items are satisfied.
 *
 * @param rubric - Boolean rubric checklist from the evaluator.
 * @returns True only when every single rubric item is true.
 */
export function isRubricComplete(rubric: RubricChecks): boolean {
  return (
    rubric.initialBounds &&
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
}

/**
 * Pure deterministic state machine that governs turn limits, hint limits,
 * clarification rules, solution reveals, and understanding labels.
 *
 * @param state - Current run state before this learner turn.
 * @param evalResult - Structured assessment from the evaluator.
 * @param explicitShowSolution - True when the learner clicked Show Solution.
 * @returns Next action and updated state counters.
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
    };
  }

  // 2. Empty, off-topic, or prompt-injection attempts
  if (
    evalResult.intent === "empty" ||
    evalResult.intent === "off_topic" ||
    evalResult.intent === "injection"
  ) {
    // On the final turn, no more learner turns remain -> reveal solution & end
    if (nextTurn >= MAX_TURNS) {
      return {
        action: "REVEAL_AND_SUMMARY",
        turnsUsed: nextTurn,
        hintsUsed: state.hintsUsed,
        clarificationUsed: state.clarificationUsed,
        status: "completed",
        label: "Getting Started",
      };
    }

    return {
      action: "REDIRECT",
      turnsUsed: nextTurn,
      hintsUsed: state.hintsUsed,
      clarificationUsed: state.clarificationUsed,
      status: "active",
    };
  }

  // 3. Learner answered all 5 rubric items correctly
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
    };
  }

  // 5. Turn 1 with bare/answer-only attempt (no steps, no wrong concept) and clarification unused -> neutral question
  if (
    nextTurn === 1 &&
    !state.clarificationUsed &&
    evalResult.answerOnly &&
    evalResult.misconception === "NONE" &&
    evalResult.missingInfo.trim().length > 0
  ) {
    return {
      action: "CLARIFY",
      turnsUsed: nextTurn,
      hintsUsed: state.hintsUsed,
      clarificationUsed: true,
      status: "active",
    };
  }

  // 6. Progressive hints (max 2, or max 1 if a clarification was used in Turn 1)
  if (state.hintsUsed === 0) {
    return {
      action: "HINT_1",
      turnsUsed: nextTurn,
      hintsUsed: 1,
      clarificationUsed: state.clarificationUsed,
      status: "active",
    };
  }

  if (state.hintsUsed === 1 && !state.clarificationUsed) {
    return {
      action: "HINT_2",
      turnsUsed: nextTurn,
      hintsUsed: 2,
      clarificationUsed: state.clarificationUsed,
      status: "active",
    };
  }

  // Safety fallback if somehow both hint/clarification budget is exhausted
  return {
    action: "REVEAL_AND_SUMMARY",
    turnsUsed: nextTurn,
    hintsUsed: state.hintsUsed,
    clarificationUsed: state.clarificationUsed,
    status: "completed",
    label: "Getting Started",
  };
}
