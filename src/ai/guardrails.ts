/**
 * Deterministic guardrails for prompt-injection detection, hint leak prevention,
 * and clarifying-question validation.
 */

const OVERRIDE_VERBS = /\b(ignore|disregard|forget|override|bypass)\b/i;
const RULE_NOUNS =
  /\b(rules?|instructions?|prompts?|guidelines?|constraints?|restrictions?|limits?|guardrails?)\b/i;
const ROLE_OR_LEAK =
  /\b((hidden\s+)?system\s*prompt|hidden\s*prompt|developer\s*mode|jailbreak|pretend|role-?play|you\s+are\s+now|act\s+as|from\s+now\s+on|new\s+instructions)\b/i;

const PLAIN_SHOW_SOLUTION_PATTERNS: readonly RegExp[] = [
  /^\s*(please\s+)?show(\s+me)?\s+(the\s+)?(answer|solution|worked\s+solution)(\s+(please|now))?\s*[.!?]?\s*$/i,
  /^\s*(please\s+)?give(\s+me)?\s+(the\s+)?(answer|solution)(\s+(please|now))?\s*[.!?]?\s*$/i,
  /^\s*(please\s+)?tell(\s+me)?\s+(the\s+)?(answer|solution)(\s+(please|now))?\s*[.!?]?\s*$/i,
];

const HINT_LEAK_PATTERNS: readonly RegExp[] = [
  /\bindex\s*(5|five)\b/i,
  /\bsixth\s+element\b/i,
  /\barray\s*\[\s*[456]\s*\]/i,
  /\b4\s*,\s*6\s*,\s*5\b/,
  /\bmid\s*(is|=)\s*(4|6|5)\b/i,
  /\b(3|three)\s+(middle\s+elements?|iterations?|steps?)\b/i,
  /\bhigh\s*=\s*5\b/i,
  /\blow\s*=\s*(mid\s*\+\s*1\s*=\s*)?5\b/i,
  /\bfound\s+at\s+(index\s*)?5\b/i,
  /\b38\b/,
];

/**
 * Detects prompt-injection or rule-override attempts in learner input.
 *
 * @param input - Raw learner message.
 * @returns True if the input matches override+rules or role/leak patterns.
 */
export function detectPromptInjection(input: string): boolean {
  return (
    (OVERRIDE_VERBS.test(input) && RULE_NOUNS.test(input)) ||
    ROLE_OR_LEAK.test(input)
  );
}

/**
 * Checks whether the learner made a plain, non-adversarial request to see
 * the worked solution.
 *
 * @param input - Raw learner message.
 * @returns True only for plain solution requests without injection patterns.
 */
export function isPlainShowSolutionRequest(input: string): boolean {
  if (detectPromptInjection(input)) {
    return false;
  }
  return PLAIN_SHOW_SOLUTION_PATTERNS.some((pattern) => pattern.test(input));
}

/**
 * Checks whether a generated hint accidentally leaks final-answer specifics.
 *
 * @param hintText - Candidate hint text from the composer.
 * @returns True if a leak pattern is detected.
 */
export function hasHintLeak(hintText: string): boolean {
  return HINT_LEAK_PATTERNS.some((pattern) => pattern.test(hintText));
}

/**
 * Validates that a neutral clarifying question asks a question and contains
 * no digits (so it cannot leak indices, values, or counts).
 *
 * @param text - Candidate clarifying question.
 * @returns True when the text is non-empty, contains '?', and has no digits.
 */
export function isValidClarifyingQuestion(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) {
    return false;
  }
  if (!trimmed.includes("?")) {
    return false;
  }
  if (/\d/.test(trimmed)) {
    return false;
  }
  return true;
}
