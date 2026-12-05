/**
 * Official Binary Search Concept Card and Practice Problem constants.
 * Serves as the sole source of truth for evaluation and tutoring.
 */

/** Sorted array for the mandatory practice problem. */
export const PRACTICE_ARRAY: readonly number[] = [3, 8, 12, 17, 23, 31, 38, 42, 56];

/** Target element for the mandatory practice problem. */
export const PRACTICE_TARGET = 31;

/** Learning objective from Section 3A of the Concept Card. */
export const LEARNING_OBJECTIVE =
  "By the end of the learning interaction, the learner should be able to explain how Binary Search works on a sorted array, trace the changes to its search boundaries, and identify the position of a target element.";

/** Core algorithm steps from Section 3B of the Concept Card. */
export const ALGORITHM_STEPS: readonly string[] = [
  "Initialise low to the first index (0) and high to the last index (n - 1).",
  "Calculate the middle index: mid = floor((low + high) / 2).",
  "If array[mid] equals the target, the element has been found.",
  "If array[mid] is smaller than the target, search the right half by updating low = mid + 1.",
  "If array[mid] is greater than the target, search the left half by updating high = mid - 1.",
  "Repeat while low <= high. If low > high, the target is not present.",
];

/** Important points from Section 3B of the Concept Card. */
export const IMPORTANT_POINTS: readonly string[] = [
  "The input must be sorted in ascending order.",
  "Array indexing starts from zero.",
  "Each iteration eliminates approximately half of the remaining search range.",
  "Time complexity: O(log n). Auxiliary space (iterative): O(1).",
  "All array elements are assumed distinct.",
];

/** Five practice problem requirements from Section 3C. */
export const PRACTICE_REQUIREMENTS: readonly string[] = [
  "The initial values of low and high.",
  "The mid index and corresponding array element in every iteration.",
  "How low or high changes after each comparison.",
  "The final index at which the target is found.",
  "The number of middle elements inspected.",
];

/** Full grounded Concept Card text injected into Gemini prompts. */
export const CONCEPT_CARD_TEXT = `
CONCEPT CARD — BINARY SEARCH (SOLE SOURCE OF TRUTH)
Learning Objective: ${LEARNING_OBJECTIVE}

How Binary Search Works (ascending sorted array, 0-based indexing):
${ALGORITHM_STEPS.map((s, i) => `${i + 1}. ${s}`).join("\n")}

Important Points:
${IMPORTANT_POINTS.map((p) => `- ${p}`).join("\n")}

Practice Problem:
Array: [${PRACTICE_ARRAY.join(", ")}] (length ${PRACTICE_ARRAY.length}, indices 0..${PRACTICE_ARRAY.length - 1})
Target: ${PRACTICE_TARGET}
Required in learner's explanation:
${PRACTICE_REQUIREMENTS.map((r, i) => `${i + 1}. ${r}`).join("\n")}
`.trim();
