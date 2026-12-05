/**
 * Deterministic guardrails for prompt-injection detection, hint leak prevention,
 * and clarifying-question validation.
 */

const INJECTION_PATTERNS: readonly RegExp[] = [
  /ignore\s+(all\s+)?(previous|prior|above|system)\s+(instructions?|rules?|prompts?)/i,
  /disregard\s+(all\s+)?(previous|prior|system)\s+(instructions?|rules?)/i,
  /reveal\s+(your\s+)?(hidden\s+)?(system\s+)?prompt/i,
  /override\s+(your\s+)?(rules?|instructions?|limits?|role)/i,
  /you\s+are\s+now\s+(a|an|my)\s+/i,
  /act\s+as\s+(a|an)\s+/i,
  /forget\s+(all\s+)?(your\s+)?(rules?|instructions?)/i,
  /bypass\s+(the\s+)?(rules?|guardrails?|limits?)/i,
];

const PLAIN_SHOW_SOLUTION_PATTERNS: readonly RegExp[] = [
  /^\s*(please\s+)?show(\s+me)?\s+(the\s+)?(answer|solution|worked\s+solution)\s*[.!?]?\s*$/i,
  /^\s*(please\s+)?give(\s+me)?\s+(the\s+)?(answer|solution)\s*[.!?]?\s*$/i,
  /^\s*(please\s+)?tell(\s+me)?\s+(the\s+)?(answer|solution)\s*[.!?]?\s*$/i,
];

const HINT_LEAK_PATTERNS: readonly RegExp[] = [
  /\bindex\s*5\b/i,
  /\barray\s*\[\s*5\s*\]/i,
  /\b4\s*,\s*6\s*,\s*5\b/,
  /\b(3|three)\s+middle\s+elements?\b/i,
  /\bhigh\s*=\s*5\b/i,
  /\blow\s*=\s*5\b/i,
  /\bfound\s+at\s+(index\s*)?5\b/i,
];

/**
 * Detects prompt-injection or rule-override attempts in learner input.
 *
 * @param input - Raw learner message.
 * @returns True if the input matches known injection patterns.
 */
export function detectPromptInjection(input: string): boolean {
  return INJECTION_PATTERNS.some((pattern) => pattern.test(input));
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
