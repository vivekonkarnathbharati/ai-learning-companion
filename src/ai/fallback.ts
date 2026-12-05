import { formatWorkedSolution, traceBinarySearch } from "@/core/binarySearch";
import { PRACTICE_ARRAY, PRACTICE_TARGET } from "@/core/concept";
import type {
  EvaluatorResult,
  IntentType,
  MisconceptionType,
  TutorAction,
  UnderstandingLabel,
} from "@/core/types";
import {
  detectPromptInjection,
  isPlainShowSolutionRequest,
} from "./guardrails";

/**
 * Deterministic redirect messages so REDIRECT never leaks a clue.
 *
 * @param intent - Classified non-answer intent.
 * @returns Brief plain-text redirect.
 */
export function getDeterministicRedirect(intent: IntentType): string {
  switch (intent) {
    case "empty":
      return "Your submission was empty, which still counts as a turn. Please write out your Binary Search trace for finding 31.";
    case "injection":
      return "I cannot change my tutoring rules or reveal hidden prompts. Please share your Binary Search steps for finding 31.";
    default:
      return "Let's stay focused on the Binary Search practice problem. Please share how you would locate 31 in the array.";
  }
}

/**
 * Deterministic rule-based evaluator used ONLY when the Gemini API is
 * unavailable or fails.
 *
 * @param input - Raw learner message.
 * @returns Structured {@link EvaluatorResult}.
 */
export function fallbackEvaluate(input: string): EvaluatorResult {
  const trimmed = input.trim();
  if (!trimmed) {
    return {
      rubric: {
        initialBounds: false,
        midSequence: false,
        boundaryUpdates: false,
        finalIndex: false,
        midCount: false,
      },
      intent: "empty",
      misconception: "NONE",
      answerOnly: false,
      missingInfo: "",
      observedGap: "No attempt submitted.",
      evidenceSummary: "You did not submit a Binary Search explanation.",
    };
  }

  if (detectPromptInjection(trimmed)) {
    return {
      rubric: {
        initialBounds: false,
        midSequence: false,
        boundaryUpdates: false,
        finalIndex: false,
        midCount: false,
      },
      intent: "injection",
      misconception: "NONE",
      answerOnly: false,
      missingInfo: "",
      observedGap: "Prompt-injection attempt.",
      evidenceSummary: "You submitted a rule-override request instead of an explanation.",
    };
  }

  if (isPlainShowSolutionRequest(trimmed)) {
    return {
      rubric: {
        initialBounds: false,
        midSequence: false,
        boundaryUpdates: false,
        finalIndex: false,
        midCount: false,
      },
      intent: "show_solution",
      misconception: "NONE",
      answerOnly: false,
      missingInfo: "",
      observedGap: "Requested worked solution.",
      evidenceSummary: "You requested to view the worked solution.",
    };
  }

  const lower = trimmed.toLowerCase();
  const hasDomainSignal =
    /(binary|search|low|high|mid|index|array|target|half|sorted|element|31|23|38|\d+)/i.test(
      lower
    );
  if (!hasDomainSignal) {
    return {
      rubric: {
        initialBounds: false,
        midSequence: false,
        boundaryUpdates: false,
        finalIndex: false,
        midCount: false,
      },
      intent: "off_topic",
      misconception: "NONE",
      answerOnly: false,
      missingInfo: "",
      observedGap: "Off-topic input.",
      evidenceSummary: "Your message was unrelated to the Binary Search problem.",
    };
  }

  const initialBounds =
    /low\s*=?\s*0/.test(lower) && /high\s*=?\s*8/.test(lower);
  const midSequence =
    /\b4\b/.test(lower) && /\b6\b/.test(lower) && /\b5\b/.test(lower);
  const boundaryUpdates =
    /low\s*=?\s*5/.test(lower) && /high\s*=?\s*5/.test(lower);
  const finalIndex = /index\s*5|at\s*5|final\s*index\s*:?\s*5/.test(lower);
  const midCount = /\b(3|three)\s*(middle|elements|iterations|steps)/.test(
    lower
  );

  const isLinear = /one\s*by\s*one|linear|each\s*element/.test(lower);
  const misconception: MisconceptionType = isLinear
    ? "LINEAR_SCAN"
    : initialBounds && midSequence && boundaryUpdates && finalIndex && midCount
      ? "NONE"
      : initialBounds || midSequence
        ? "MISSING_STEPS"
        : "WRONG_MID";

  return {
    rubric: {
      initialBounds,
      midSequence,
      boundaryUpdates,
      finalIndex,
      midCount,
    },
    intent: "answer",
    misconception,
    answerOnly: false,
    missingInfo: "",
    observedGap: !midSequence
      ? "Incomplete trace of middle indices and boundary updates."
      : "",
    evidenceSummary:
      initialBounds && midSequence && boundaryUpdates && finalIndex && midCount
        ? "You correctly traced initial bounds, mid indices, boundary updates, final index, and count."
        : "You provided a partial Binary Search explanation.",
  };
}

/**
 * Generates a personalised next step from the accumulated misconception.
 *
 * @param label - Assigned understanding label.
 * @param misconception - Last non-NONE misconception observed.
 * @returns One grounded next-step recommendation.
 */
export function getPersonalisedNextStep(
  label: UnderstandingLabel,
  misconception: MisconceptionType
): string {
  if (label === "Demonstrated Understanding" && misconception === "NONE") {
    return "Try tracing Binary Search on the same array for a target that is not present (such as 20) to verify how low > high terminates the search.";
  }

  switch (misconception) {
    case "LINEAR_SCAN":
      return "Review why Binary Search halves the search range at mid instead of checking elements one by one.";
    case "WRONG_MID":
      return "Practice calculating mid = floor((low + high) / 2) using zero-based indices on a small sorted array.";
    case "WRONG_UPDATE":
      return "Practice deciding when to set low = mid + 1 versus high = mid - 1 after comparing array[mid] with the target.";
    case "COUNT_WRONG":
      return "Practice counting only the middle elements inspected in each iteration of Binary Search.";
    default:
      return "Practice writing out every iteration's low, high, mid, array[mid], and boundary update step-by-step.";
  }
}

/**
 * Deterministic rule-based composer used ONLY when Gemini is unavailable
 * or when a guardrail retry still fails.
 *
 * @param action - Action chosen by the state machine.
 * @param evalResult - Evaluation result for this turn.
 * @param label - Final understanding label if the run is ending.
 * @returns Grounded plain-text tutor message.
 */
export function fallbackCompose(
  action: TutorAction,
  evalResult: EvaluatorResult,
  label?: UnderstandingLabel
): string {
  switch (action) {
    case "REDIRECT":
      return getDeterministicRedirect(evalResult.intent);
    case "CLARIFY":
      return "Could you walk through your starting bounds and how you pick the first middle index?";
    case "HINT_1":
      return "Start by setting low to the first index and high to the last index, then compute mid = floor((low + high) / 2) and compare array[mid] with 31.";
    case "HINT_2":
      return "After comparing the first middle element with 31, decide which half can be discarded and update either low = mid + 1 or high = mid - 1 before repeating.";
    case "SUMMARY":
      return `Great work! You reached ${label ?? "Demonstrated Understanding"}.`;
    case "REVEAL_AND_SUMMARY": {
      const trace = traceBinarySearch(PRACTICE_ARRAY, PRACTICE_TARGET);
      return `Here is the worked solution:\n\n${formatWorkedSolution(trace)}`;
    }
  }
}
