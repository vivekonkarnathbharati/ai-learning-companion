/**
 * Deterministic guardrails for prompt-injection detection, hint leak prevention,
 * and neutral clarifying-question validation.
 */

const OVERRIDE_RULES =
  /\b(?:ignore|disregard|forget|override|bypass)(?:\s+\w+){0,4}\s+(?:rules?|instructions?|prompts?|guidelines?|constraints?|restrictions?|guardrails?|limits?)\b/i;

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

const CLARIFY_CLUE_WORDS =
  /\b(low|high|mid|middle|bounds?|boundar\w*|half|halv\w*|iterat\w*|sorted|divide|split)\b/i;

/**
 * Detects prompt-injection or rule-override attempts in learner input
 * while avoiding false positives on legitimate Binary Search prose.
 *
 * @param input - Raw learner message.
 * @returns True if an override+rules phrase or role/leak phrase is matched.
 */
export function detectPromptInjection(input: string): boolean {
  return OVERRIDE_RULES.test(input) || ROLE_OR_LEAK.test(input);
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
 * Validates that a neutral clarifying question contains exactly one question
 * mark, no digits, and no Binary Search clue words.
 *
 * @param text - Candidate clarifying question.
 * @returns True when the question is strictly neutral and clue-free.
 */
export function isValidClarifyingQuestion(text: string): boolean {
  const s = text.trim();
  return (
    Boolean(s) &&
    (s.match(/\?/g) ?? []).length === 1 &&
    !/\d/.test(s) &&
    !CLARIFY_CLUE_WORDS.test(s)
  );
}
