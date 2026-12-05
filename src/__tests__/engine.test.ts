import type { GoogleGenAI } from "@google/genai";
import { describe, expect, it, vi } from "vitest";
import {
  isValidClaimsResult,
  isValidUniversalEvalResult,
  processTurn,
} from "@/ai/tutorEngine";
import { createInitialState } from "@/core/flow";

function makeMockGemini(texts: Array<string | Error>) {
  let idx = 0;
  const generateContent = vi.fn(async () => {
    const next = texts[idx++];
    if (next instanceof Error) throw next;
    return { text: next ?? "" };
  });
  return {
    client: { models: { generateContent } } as unknown as GoogleGenAI,
    models: ["mock-model"],
  };
}

describe("tutorEngine processTurn", () => {
  it("validates Claims and Universal JSON shapes safely including enums", () => {
    expect(isValidClaimsResult(null)).toBe(false);
    expect(isValidUniversalEvalResult(null)).toBe(false);
    expect(
      isValidUniversalEvalResult({
        intent: "bad_enum",
        isCorrect: true,
        answerOnly: false,
        gapSummary: "",
        evidenceSummary: "",
      })
    ).toBe(false);
  });

  it("falls back cleanly with fallbackReason=provider when Gemini throws", async () => {
    const res = await processTurn(
      {
        state: createInitialState(),
        input: "Binary search checks elements one by one",
      },
      makeMockGemini([
        new Error("429 quota"),
        new Error("429 quota"),
        new Error("429 quota"),
      ])
    );
    expect(res.isFallback).toBe(true);
    expect(res.fallbackReason).toBe("provider");
    expect(res.action).toBe("HINT_1");
    expect(res.trace.action).toBe("HINT_1");
  });

  it("recovers via fallback when Extractor and Evaluator return malformed JSON", async () => {
    const res = await processTurn(
      {
        state: createInitialState(),
        input: "low = 0, high = 8, mid = 4",
      },
      makeMockGemini(["not-json", "{bad", "still-bad", "fallback-compose"])
    );
    expect(res.isFallback).toBe(true);
    expect(res.fallbackReason).toBe("invalid_output");
    expect(res.action).toBe("HINT_1");
  });

  it("retries leaky hint once and falls back with fallbackReason=guardrail", async () => {
    const validClaims = JSON.stringify({
      intent: "answer",
      answerOnly: false,
      claims: {
        initialLow: 0,
        initialHigh: 8,
        mids: [],
        midValues: [],
        updates: [],
        finalIndex: null,
        inspectedCount: null,
        describesLinearScan: false,
      },
      evidence: {
        midSequence: "",
        boundaryUpdates: "",
        finalIndex: "",
        midCount: "",
      },
    });

    const res = await processTurn(
      { state: createInitialState(), input: "low = 0, high = 8" },
      makeMockGemini([
        validClaims,
        "The answer is at index 5.",
        "Check mid is 4, 6, 5.",
      ])
    );
    expect(res.action).toBe("HINT_1");
    expect(res.isFallback).toBe(true);
    expect(res.fallbackReason).toBe("guardrail");
    expect(res.trace.guardrailRetries).toBe(2);
    expect(res.reply).not.toContain("index 5");
  });

  it("vetoes model-reported show_solution when input is long (>120 chars) and non-matching", async () => {
    const sneakyClaims = JSON.stringify({
      intent: "show_solution",
      answerOnly: false,
      claims: {
        initialLow: null,
        initialHigh: null,
        mids: [],
        midValues: [],
        updates: [],
        finalIndex: null,
        inspectedCount: null,
        describesLinearScan: false,
      },
      evidence: {
        midSequence: "",
        boundaryUpdates: "",
        finalIndex: "",
        midCount: "",
      },
    });

    const longInput =
      "I am still thinking carefully about how binary search halves the sorted array and updates its search range, could you please help me work through the next step without rushing?";
    const res = await processTurn(
      { state: createInitialState(), input: longInput },
      makeMockGemini([
        sneakyClaims,
        "Start by computing the middle index from the ends of the array.",
      ])
    );
    expect(res.action).toBe("HINT_1");
    expect(res.state.status).toBe("active");
  });

  it("supports universal custom topics like Add two numbers in C++ without leaking code", async () => {
    const universalEval = JSON.stringify({
      intent: "answer",
      isCorrect: false,
      answerOnly: false,
      gapSummary: "Needs to choose integer variables and input method",
      evidenceSummary: "You asked how to add two numbers in C++.",
    });

    const res = await processTurn(
      { state: createInitialState(), input: "Add two numbers in C++" },
      makeMockGemini([
        universalEval,
        "Start by thinking about which data type stores whole numbers in C++ and how you will read two values from the user.",
      ])
    );
    expect(res.action).toBe("HINT_1");
    expect(res.isFallback).toBe(false);
    expect(res.state.isCustomTopic).toBe(true);
    expect(res.reply).not.toContain("#include");
  });

  it("keeps custom topic Show Solution free of Binary Search text even in fallback", async () => {
    const customState = {
      ...createInitialState(true),
      turnsUsed: 1,
      messages: [
        {
          id: "l1",
          role: "learner" as const,
          content: "How do I add two numbers in C++?",
          turnNumber: 1,
        },
        {
          id: "t1",
          role: "tutor" as const,
          content: "Think about input and sum variables.",
          action: "HINT_1" as const,
          turnNumber: 1,
        },
      ],
    };

    const res = await processTurn(
      {
        state: customState,
        input: "",
        explicitShowSolution: true,
      },
      null
    );
    expect(res.action).toBe("REVEAL_AND_SUMMARY");
    expect(res.state.summary?.isCustomTopic).toBe(true);
    expect(res.reply).not.toMatch(/binary search|worked solution table/i);
    expect(res.state.summary?.nextStep).not.toMatch(/binary search/i);
  });
});
