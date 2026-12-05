import { formatWorkedSolution, traceBinarySearch } from "@/core/binarySearch";
import { PRACTICE_ARRAY, PRACTICE_TARGET } from "@/core/concept";
import type {
  EvaluatorResult,
  TutorAction,
  UnderstandingLabel,
} from "@/core/types";
import {
  detectPromptInjection,
  isPlainShowSolutionRequest,
} from "./guardrails";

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
      missingInfo: "",
      observedGap: "No attempt submitted.",
      evidenceSummary: "No Binary Search reasoning was provided.",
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
      missingInfo: "",
      observedGap: "Prompt-injection attempt.",
      evidenceSummary: "Submitted a rule-override request instead of an answer.",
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
      missingInfo: "",
      observedGap: "Requested worked solution.",
      evidenceSummary: "Learner requested the worked solution.",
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
      missingInfo: "",
      observedGap: "Off-topic input.",
      evidenceSummary: "Input was unrelated to the Binary Search problem.",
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

  return {
    rubric: {
      initialBounds,
      midSequence,
      boundaryUpdates,
      finalIndex,
      midCount,
    },
    intent: "answer",
    misconception:
      initialBounds || midSequence ? "MISSING_STEPS" : "WRONG_MID",
    missingInfo:
      !initialBounds && !midSequence
        ? "Missing initial bounds and iteration trace."
        : "",
    observedGap: !midSequence
      ? "Incomplete trace of middle indices and boundary updates."
      : "",
    evidenceSummary:
      initialBounds && midSequence && boundaryUpdates && finalIndex && midCount
        ? "Correctly traced initial bounds, mid indices, boundary updates, final index, and count."
        : "Partial or incomplete Binary Search trace.",
  };
}

/**
 * Deterministic rule-based composer used ONLY when Gemini is unavailable
 * or when a guardrail retry still fails.
 *
 * @param action - Action chosen by the state machine.
 * @param evalResult - Evaluation result for this turn.
 * @param label - Final understanding label if the run is ending.
 * @returns Grounded tutor message.
 */
export function fallbackCompose(
  action: TutorAction,
  evalResult: EvaluatorResult,
  label?: UnderstandingLabel
): string {
  switch (action) {
    case "REDIRECT":
      return "Please share your Binary Search trace for finding 31 in [3, 8, 12, 17, 23, 31, 38, 42, 56], including initial low/high and mid steps.";
    case "CLARIFY":
      return "Could you walk through your starting bounds and how you pick the first middle index?";
    case "HINT_1":
      return "Start by setting low to the first index and high to the last index, then compute mid = floor((low + high) / 2) and compare array[mid] with 31.";
    case "HINT_2":
      return "After comparing the first middle element with 31, decide which half can be discarded and update either low = mid + 1 or high = mid - 1 before repeating.";
    case "SUMMARY":
      return `Great work! Understanding Level: ${label ?? "Demonstrated Understanding"}. ${evalResult.evidenceSummary} Next step: Try tracing Binary Search on the same array for a target that is not present (such as 20) to see how low > high terminates the search.`;
    case "REVEAL_AND_SUMMARY": {
      const trace = traceBinarySearch(PRACTICE_ARRAY, PRACTICE_TARGET);
      return `Here is the worked solution:\n\n${formatWorkedSolution(trace)}\n\nUnderstanding Level: ${label ?? "Getting Started"}. Next step: Practice computing mid = floor((low + high) / 2) and updating low or high step-by-step on a smaller sorted array.`;
    }
  }
}
