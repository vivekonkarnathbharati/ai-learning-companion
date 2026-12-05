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

/** Targeted pedagogical focus for the next hint. */
export type HintFocus =
  | "CONCEPT_LINEAR"
  | "FIRST_MID"
  | "UPDATES"
  | "REMAINING_ITERATIONS"
  | "FINAL_INDEX"
  | "COUNT";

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

/** Reason a fallback message was used, if any. */
export type FallbackReason = "provider" | "guardrail" | "invalid_output" | null;

/** Five rubric checkpoints tracked for a practice problem answer. */
export interface RubricChecks {
  /** Initial low = 0 and high = 8 (stated or implied by correct first mid). */
  initialBounds: boolean;
  /** Learner traced the mid sequence 4, 6, 5 (and array[mid] values). */
  midSequence: boolean;
  /** Learner explained how low or high updates correctly after each comparison. */
  boundaryUpdates: boolean;
  /** Learner identified final index 5 for target 31. */
  finalIndex: boolean;
  /** Learner stated 3 middle elements were inspected. */
  midCount: boolean;
}

/** Structured numeric/factual claims extracted from learner messages. */
export interface LearnerClaims {
  initialLow: number | null;
  initialHigh: number | null;
  mids: number[];
  midValues: number[];
  updates: Array<{ variable: "low" | "high"; newValue: number }>;
  finalIndex: number | null;
  inspectedCount: number | null;
  describesLinearScan: boolean;
}

/** Verbatim learner quotes supporting extracted claims. */
export interface ExtractedEvidence {
  midSequence: string;
  boundaryUpdates: string;
  finalIndex: string;
  midCount: string;
}

/** Structured payload returned by the Gemini Claims Extractor. */
export interface ClaimsExtractionResult {
  intent: IntentType;
  answerOnly: boolean;
  claims: LearnerClaims;
  evidence: ExtractedEvidence;
}

/** Structured evaluation passed to the state machine. */
export interface EvaluatorResult {
  rubric: RubricChecks;
  intent: IntentType;
  misconception: MisconceptionType;
  hintFocus: HintFocus;
  answerOnly: boolean;
  missingInfo: string;
  observedGap: string;
  evidenceSummary: string;
  evidenceLedger?: EvidenceLedgerItem[];
  isCustomTopic?: boolean;
}

/** Single item in the post-run verbatim evidence ledger. */
export interface EvidenceLedgerItem {
  item: string;
  shown: boolean;
  quote?: string;
}

/** Under-the-hood trace metadata exposed for the judge/evaluator view. */
export interface TurnTrace {
  intent: IntentType;
  rubric: RubricChecks;
  misconception: MisconceptionType;
  hintFocus: HintFocus;
  action: TutorAction;
  reason: string;
  guardrailRetries: number;
  model: string;
  latencyMs: number;
  fallbackReason: FallbackReason;
}

/** Single message in the tutoring conversation. */
export interface ChatMessage {
  id: string;
  role: "learner" | "tutor";
  content: string;
  action?: TutorAction;
  turnNumber: number;
  isFallback?: boolean;
  fallbackReason?: FallbackReason;
}

/** Lifecycle status of a tutoring run. */
export type RunStatus = "active" | "completed";

/** Final end-of-run assessment displayed to the learner. */
export interface SummaryData {
  label: UnderstandingLabel;
  explanation: string;
  nextStep: string;
  workedSolution?: string;
  evidenceLedger?: EvidenceLedgerItem[];
  isCustomTopic?: boolean;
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
  isCustomTopic?: boolean;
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
  fallbackReason: FallbackReason;
  trace: TurnTrace;
}
