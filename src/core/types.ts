/**
 * Core domain types for The AI Learning Companion (Binary Search Socratic Tutor).
 */

/** Classified intent of the learner's submitted message. */
export type IntentType =
  | "answer"
  | "off_topic"
  | "empty"
  | "injection"
  | "show_solution";

/** Specific Binary Search misconception detected in the learner's attempt. */
export type MisconceptionType =
  | "LINEAR_SCAN"
  | "WRONG_MID"
  | "WRONG_UPDATE"
  | "MISSING_STEPS"
  | "COUNT_WRONG"
  | "NONE";

/** Prescribed end-of-run understanding labels from the specification. */
export type UnderstandingLabel =
  | "Demonstrated Understanding"
  | "Developing"
  | "Getting Started";

/** Deterministic tutor action chosen by the application state machine. */
export type TutorAction =
  | "SUMMARY"
  | "REDIRECT"
  | "REVEAL_AND_SUMMARY"
  | "CLARIFY"
  | "HINT_1"
  | "HINT_2";

/** Five rubric checkpoints required for a complete practice problem answer. */
export interface RubricChecks {
  /** Learner stated initial low = 0 and high = 8 (or equivalent bounds). */
  initialBounds: boolean;
  /** Learner traced the mid sequence 4, 6, 5 (and array[mid] values). */
  midSequence: boolean;
  /** Learner explained how low or high updates after each comparison. */
  boundaryUpdates: boolean;
  /** Learner identified final index 5 for target 31. */
  finalIndex: boolean;
  /** Learner stated 3 middle elements were inspected. */
  midCount: boolean;
}

/** Structured evaluation returned by the Evaluator LLM (or fallback). */
export interface EvaluatorResult {
  rubric: RubricChecks;
  intent: IntentType;
  misconception: MisconceptionType;
  /** True only when learner gave a bare conclusion or minimal non-conceptual reply with no steps and no wrong concept. */
  answerOnly: boolean;
  /** Non-empty only when essential info is missing and a neutral question helps. */
  missingInfo: string;
  /** Concise description of the observed conceptual gap, if any. */
  observedGap: string;
  /** Brief evidence-based summary of what the learner demonstrated. */
  evidenceSummary: string;
}

/** Single message in the tutoring conversation. */
export interface ChatMessage {
  id: string;
  role: "learner" | "tutor";
  content: string;
  action?: TutorAction;
  turnNumber: number;
  isFallback?: boolean;
}

/** Lifecycle status of a tutoring run. */
export type RunStatus = "active" | "completed";

/** Final end-of-run assessment displayed to the learner. */
export interface SummaryData {
  label: UnderstandingLabel;
  explanation: string;
  nextStep: string;
  workedSolution?: string;
}

/** Complete client/server state for one tutoring run. */
export interface TutorState {
  turnsUsed: number;
  hintsUsed: number;
  clarificationUsed: boolean;
  status: RunStatus;
  messages: ChatMessage[];
  lastMisconception: MisconceptionType;
  summary: SummaryData | null;
  fallbackUsed: boolean;
}

/** Request payload for POST /api/turn. */
export interface TurnRequest {
  state: TutorState;
  input: string;
  explicitShowSolution?: boolean;
}

/** Response payload for POST /api/turn. */
export interface TurnResponse {
  state: TutorState;
  reply: string;
  action: TutorAction;
  isFallback: boolean;
}
