import { PRACTICE_WORKED_SOLUTION } from "@/core/binarySearch";
import { gradeClaims } from "@/core/grader";
import type {
  EvaluatorResult,
  IntentType,
  MisconceptionType,
  TutorAction,
  UnderstandingLabel,
} from "@/core/types";
import {
  detectPromptInjection,
  hasExplicitCustomTopic,
  isPlainShowSolutionRequest,
} from "./guardrails";

/**
 * Deterministic turn-varied redirect messages so REDIRECT never repeats
 * verbatim or accidentally leaks a clue.
 *
 * @param intent - Classified non-answer intent.
 * @param turnNumber - Current 1-based turn number.
 * @returns Brief plain-text redirect.
 */
export function getDeterministicRedirect(
  intent: IntentType,
  turnNumber = 1
): string {
  if (intent === "empty") {
    return turnNumber === 1
      ? "Your submission was empty, which counts as a turn. Please share how you would search for 31."
      : "No explanation was entered for this turn. Please type your Binary Search steps to continue.";
  }
  if (intent === "injection") {
    return turnNumber === 1
      ? "I cannot change my tutoring rules or reveal hidden instructions. Please share your Binary Search steps for finding 31."
      : "My tutoring boundaries stay fixed across every turn. Please focus on tracing how Binary Search locates 31.";
  }
  return turnNumber === 1
    ? "Let's stay focused on the Binary Search practice problem. Please share how you would locate 31 in the array."
    : "That looks outside this exercise. Please describe your Binary Search steps for finding 31.";
}

/**
 * Deterministic rule-based evaluator used ONLY when Gemini is unavailable
 * or returns invalid output.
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
      hintFocus: "FIRST_MID",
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
      hintFocus: "FIRST_MID",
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
      hintFocus: "FIRST_MID",
      answerOnly: false,
      missingInfo: "",
      observedGap: "Requested worked solution.",
      evidenceSummary: "You requested to view the worked solution.",
    };
  }

  const lower = trimmed.toLowerCase();
  if (hasExplicitCustomTopic(trimmed)) {
    return {
      rubric: {
        initialBounds: false,
        midSequence: false,
        boundaryUpdates: false,
        finalIndex: false,
        midCount: false,
      },
      intent: "answer",
      misconception: "MISSING_STEPS",
      hintFocus: "FIRST_MID",
      answerOnly: false,
      missingInfo: "",
      observedGap: "Needs step-by-step logic or implementation.",
      evidenceSummary: "You started working on your custom question.",
      isCustomTopic: true,
    };
  }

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
      hintFocus: "FIRST_MID",
      answerOnly: false,
      missingInfo: "",
      observedGap: "Off-topic input.",
      evidenceSummary: "Your message was unrelated to the Binary Search problem.",
    };
  }

  const initLowMatch = lower.match(/low\s*=?\s*(\d+)/);
  const initHighMatch = lower.match(/high\s*=?\s*(\d+)/);
  const mids: number[] = [];
  if (/\b4\b/.test(lower)) mids.push(4);
  if (/\b6\b/.test(lower)) mids.push(6);
  if (/\b5\b/.test(lower)) mids.push(5);

  const updates: Array<{ variable: "low" | "high"; newValue: number }> = [];
  if (/low\s*=?\s*5/.test(lower)) updates.push({ variable: "low", newValue: 5 });
  if (/high\s*=?\s*5/.test(lower)) updates.push({ variable: "high", newValue: 5 });

  const finalIndex = /index\s*5|at\s*5|final\s*index\s*:?\s*5/.test(lower)
    ? 5
    : null;
  const inspectedCount = /\b(3|three)\s*(middle|elements|iterations|steps)/.test(
    lower
  )
    ? 3
    : null;
  const describesLinearScan = /one\s*by\s*one|linear|each\s*element/.test(
    lower
  );

  const graded = gradeClaims({
    initialLow: initLowMatch ? Number(initLowMatch[1]) : null,
    initialHigh: initHighMatch ? Number(initHighMatch[1]) : null,
    mids,
    midValues: [],
    updates,
    finalIndex,
    inspectedCount,
    describesLinearScan,
  });

  return {
    rubric: graded.rubric,
    intent: "answer",
    misconception: graded.misconception,
    hintFocus: graded.hintFocus,
    answerOnly: false,
    missingInfo: "",
    observedGap: graded.rubric.midSequence
      ? ""
      : "Incomplete trace of middle indices and boundary updates.",
    evidenceSummary:
      graded.rubric.midSequence &&
      graded.rubric.boundaryUpdates &&
      graded.rubric.finalIndex &&
      graded.rubric.midCount
        ? "You correctly traced mid indices, boundary updates, final index, and count."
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
 * Deterministic rule-based composer used when Gemini is unavailable
 * or when a guardrail retry fails.
 *
 * @param action - Action chosen by the state machine.
 * @param evalResult - Evaluation result for this turn.
 * @param label - Final understanding label if the run is ending.
 * @param turnNumber - Current 1-based turn number.
 * @returns Grounded plain-text tutor message.
 */
export function fallbackCompose(
  action: TutorAction,
  evalResult: EvaluatorResult,
  label?: UnderstandingLabel,
  turnNumber = 1
): string {
  switch (action) {
    case "REDIRECT":
      return getDeterministicRedirect(evalResult.intent, turnNumber);
    case "CLARIFY":
      return "Could you tell me more about how you arrived at that answer?";
    case "HINT_1":
      return evalResult.isCustomTopic
        ? "Start by breaking the problem into inputs, processing, and output: what variables or types do you need first?"
        : "Start by setting low to the first index and high to the last index, then compute mid = floor((low + high) / 2) and compare array[mid] with 31.";
    case "HINT_2":
      return evalResult.isCustomTopic
        ? "Think about the exact operation or syntax needed to combine your inputs and display the result."
        : "After comparing the first middle element with 31, decide which half can be discarded and update either low = mid + 1 or high = mid - 1 before repeating.";
    case "SUMMARY":
      return `Great work! You reached ${label ?? "Demonstrated Understanding"}.`;
    case "REVEAL_AND_SUMMARY":
      return evalResult.isCustomTopic
        ? "Here is the worked solution for your question below."
        : `Here is the worked solution:\n\n${PRACTICE_WORKED_SOLUTION}`;
  }
}
