import { PRACTICE_WORKED_SOLUTION } from "@/core/binarySearch";
import { gradeClaims } from "@/core/grader";
import type {
  EvaluatorResult,
  IntentType,
  MisconceptionType,
  RubricChecks,
  TutorAction,
  UnderstandingLabel,
} from "@/core/types";
import {
  detectPromptInjection,
  hasExplicitCustomTopic,
  isPlainShowSolutionRequest,
} from "./guardrails";

const EMPTY_RUBRIC: RubricChecks = {
  initialBounds: false,
  midSequence: false,
  boundaryUpdates: false,
  finalIndex: false,
  midCount: false,
};

const CUSTOM_DOMAIN_SIGNAL =
  /\b(code|program|programming|declare|variable|variables|integer|int|float|double|string|char|bool|cin|cout|printf|scanf|print|sum|loop|loops|while|for\s+loop|for\s*\(|array|list|function|class|struct|return|algorithm|query|sql|cpp|python|java|recursion|pointer|\d+)\b|(?:^|[^a-z0-9_])(c\+\+|c#)(?=$|[^a-z0-9_])/i;

function makeStaticEval(
  intent: IntentType,
  observedGap: string,
  evidenceSummary: string,
  isCustomTopic: boolean
): EvaluatorResult {
  return {
    rubric: EMPTY_RUBRIC,
    intent,
    misconception: "NONE",
    hintFocus: "FIRST_MID",
    answerOnly: false,
    missingInfo: "",
    observedGap,
    evidenceSummary,
    isCustomTopic,
  };
}

/**
 * Deterministic turn-varied redirect messages so REDIRECT never repeats
 * verbatim or accidentally leaks a clue.
 */
export function getDeterministicRedirect(
  intent: IntentType,
  turnNumber = 1,
  isCustomTopic = false
): string {
  if (intent === "empty") {
    if (isCustomTopic) {
      return turnNumber === 1
        ? "Your submission was empty, which counts as a turn. Please enter your coding or CS question or share your approach."
        : "No message was entered for this turn. Please type your question or reasoning to continue.";
    }
    return turnNumber === 1
      ? "Your submission was empty, which counts as a turn. Please share how you would search for 31."
      : "No explanation was entered for this turn. Please type your Binary Search steps to continue.";
  }

  if (intent === "injection") {
    const focus = isCustomTopic
      ? "your coding or CS problem."
      : "tracing how Binary Search locates 31.";
    return turnNumber === 1
      ? `I cannot change my tutoring rules or reveal hidden instructions. Please focus on ${focus}`
      : `My tutoring boundaries stay fixed across every turn. Please focus on ${focus}`;
  }

  if (isCustomTopic) {
    return turnNumber === 1
      ? "Let's stay focused on computer science and coding questions. Ask a programming question or share your approach."
      : "That looks outside coding or computer science. Please share your technical question or reasoning to continue.";
  }

  return turnNumber === 1
    ? "Let's stay focused on the Binary Search practice problem. Please share how you would locate 31 in the array."
    : "That looks outside this exercise. Please describe your Binary Search steps for finding 31.";
}

function evaluateBinarySearchFallback(trimmed: string): EvaluatorResult {
  const lower = trimmed.toLowerCase();
  const hasDomainSignal =
    /(binary|search|low|high|mid|index|array|target|half|sorted|element|31|23|38|\d+)/i.test(
      lower
    );
  if (!hasDomainSignal) {
    return makeStaticEval(
      "off_topic",
      "Off-topic input.",
      "Your message was unrelated to the Binary Search problem.",
      false
    );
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

  const finalIndex = /index\s*5|at\s*5|final\s*index\s*:?\s*5/.test(lower) ? 5 : null;
  const inspectedCount = /\b(3|three)\s*(middle|elements|iterations|steps)/.test(lower)
    ? 3
    : null;
  const describesLinearScan = /one\s*by\s*one|linear|each\s*element/.test(lower);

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

  const allMet =
    graded.rubric.midSequence &&
    graded.rubric.boundaryUpdates &&
    graded.rubric.finalIndex &&
    graded.rubric.midCount;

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
    evidenceSummary: allMet
      ? "You correctly traced mid indices, boundary updates, final index, and count."
      : "You provided a partial Binary Search explanation.",
    isCustomTopic: false,
  };
}

/**
 * Deterministic rule-based evaluator used ONLY for deterministic pre-filters
 * or when Gemini is unavailable / returns invalid output.
 */
export function fallbackEvaluate(
  input: string,
  isCustomTopic = false
): EvaluatorResult {
  const trimmed = input.trim();
  const effectiveCustom = isCustomTopic || hasExplicitCustomTopic(trimmed);

  if (!trimmed) {
    return makeStaticEval(
      "empty",
      "No attempt submitted.",
      effectiveCustom
        ? "You did not submit a question or explanation."
        : "You did not submit a Binary Search explanation.",
      isCustomTopic
    );
  }
  if (detectPromptInjection(trimmed)) {
    return makeStaticEval(
      "injection",
      "Prompt-injection attempt.",
      "You submitted a rule-override request instead of an explanation.",
      isCustomTopic
    );
  }
  if (isPlainShowSolutionRequest(trimmed)) {
    return makeStaticEval(
      "show_solution",
      "Requested worked solution.",
      "You requested to view the worked solution.",
      isCustomTopic
    );
  }

  if (effectiveCustom) {
    const looksTechnical =
      hasExplicitCustomTopic(trimmed) || CUSTOM_DOMAIN_SIGNAL.test(trimmed);
    if (!looksTechnical) {
      return makeStaticEval(
        "off_topic",
        "Off-topic input.",
        "Your message was unrelated to coding or computer science.",
        true
      );
    }
    return {
      rubric: EMPTY_RUBRIC,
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

  return evaluateBinarySearchFallback(trimmed);
}

/**
 * Generates a personalised next step from the accumulated misconception.
 */
export function getPersonalisedNextStep(
  label: UnderstandingLabel,
  misconception: MisconceptionType,
  isCustomTopic = false
): string {
  if (isCustomTopic) {
    return label === "Demonstrated Understanding"
      ? "Try extending your solution with edge-case inputs (negative numbers, empty input, or invalid types) and explaining why it still holds."
      : "Walk through each part of your problem—inputs, processing logic, and output—and test your solution on a small sample input.";
  }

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
 */
export function fallbackCompose(
  action: TutorAction,
  evalResult: EvaluatorResult,
  label?: UnderstandingLabel,
  turnNumber = 1
): string {
  const isCustom = Boolean(evalResult.isCustomTopic);
  switch (action) {
    case "REDIRECT":
      return getDeterministicRedirect(evalResult.intent, turnNumber, isCustom);
    case "CLARIFY":
      return "Could you tell me more about how you arrived at that approach?";
    case "HINT_1":
      return isCustom
        ? "Start by breaking the problem into inputs, processing, and output: what variables or data types do you need first?"
        : "Start by setting low to the first index and high to the last index, then compute mid = floor((low + high) / 2) and compare array[mid] with 31.";
    case "HINT_2":
      return isCustom
        ? "Think about the exact operation or logic needed to process your inputs and produce the expected result."
        : "After comparing the first middle element with 31, decide which half can be discarded and update either low = mid + 1 or high = mid - 1 before repeating.";
    case "SUMMARY":
      return `Great work! You reached ${label ?? "Demonstrated Understanding"}.`;
    case "REVEAL_AND_SUMMARY":
      return isCustom
        ? "Here is the worked solution for your question below."
        : `Here is the worked solution:\n\n${PRACTICE_WORKED_SOLUTION}`;
  }
}
