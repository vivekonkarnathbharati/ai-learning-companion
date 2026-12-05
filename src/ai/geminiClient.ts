import { GoogleGenAI } from "@google/genai";

export const TURN_DEADLINE_MS = 22000;
const PER_CALL_MAX_MS = 9000;

/** Minimal interface for Gemini client injection in tests. */
export interface GeminiConfig {
  client: GoogleGenAI;
  models: string[];
}

let cachedApiKey = "";
let cachedClient: GoogleGenAI | null = null;

/**
 * Returns a cached singleton GoogleGenAI client and ordered model list
 * to avoid re-allocating HTTP/client resources on every request.
 */
export function getGeminiConfig(): GeminiConfig | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;

  if (!cachedClient || cachedApiKey !== apiKey) {
    cachedClient = new GoogleGenAI({ apiKey });
    cachedApiKey = apiKey;
  }

  const primary = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
  const secondary =
    process.env.GEMINI_FALLBACK_MODEL !== undefined
      ? process.env.GEMINI_FALLBACK_MODEL.trim()
      : "gemini-2.5-flash-lite";
  const models =
    secondary && secondary !== primary ? [primary, secondary] : [primary];

  return { client: cachedClient, models };
}

/**
 * Wraps an async Gemini API call with a bounded deadline timer that always cleans up.
 */
export function withDeadline<T>(promise: Promise<T>, deadline: number): Promise<T> {
  const remaining = Math.max(500, Math.min(PER_CALL_MAX_MS, deadline - Date.now()));
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Gemini timeout")), remaining);
    promise
      .then((val) => {
        clearTimeout(timer);
        resolve(val);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

/**
 * Checks whether an error reflects rate-limiting or transient overload (429/503).
 */
export function isQuotaOrOverloadError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /\b(429|503|quota|overloaded|rate)\b/i.test(msg);
}
