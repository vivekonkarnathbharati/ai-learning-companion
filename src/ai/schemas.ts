import { Type, type Schema } from "@google/genai";

/**
 * Structured JSON schema for the Gemini Claims Extractor.
 * The model only extracts learner claims and verbatim quotes; code grades.
 */
export const CLAIMS_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    intent: {
      type: Type.STRING,
      enum: ["answer", "off_topic", "empty", "injection", "show_solution"],
    },
    answerOnly: {
      type: Type.BOOLEAN,
      description:
        "True ONLY if the learner gave a bare conclusion (e.g. '5' or 'index 5') with no steps and no wrong concept.",
    },
    claims: {
      type: Type.OBJECT,
      properties: {
        initialLow: { type: Type.INTEGER, nullable: true },
        initialHigh: { type: Type.INTEGER, nullable: true },
        mids: { type: Type.ARRAY, items: { type: Type.INTEGER } },
        midValues: { type: Type.ARRAY, items: { type: Type.INTEGER } },
        updates: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              variable: { type: Type.STRING, enum: ["low", "high"] },
              newValue: { type: Type.INTEGER },
            },
            required: ["variable", "newValue"],
          },
        },
        finalIndex: { type: Type.INTEGER, nullable: true },
        inspectedCount: { type: Type.INTEGER, nullable: true },
        describesLinearScan: { type: Type.BOOLEAN },
      },
      required: ["mids", "midValues", "updates", "describesLinearScan"],
    },
    evidence: {
      type: Type.OBJECT,
      properties: {
        midSequence: { type: Type.STRING },
        boundaryUpdates: { type: Type.STRING },
        finalIndex: { type: Type.STRING },
        midCount: { type: Type.STRING },
      },
      required: ["midSequence", "boundaryUpdates", "finalIndex", "midCount"],
    },
  },
  required: ["intent", "answerOnly", "claims", "evidence"],
};

/**
 * Structured JSON schema for the legacy boolean Evaluator fallback.
 */
export const EVALUATOR_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    rubric: {
      type: Type.OBJECT,
      properties: {
        initialBounds: { type: Type.BOOLEAN },
        midSequence: { type: Type.BOOLEAN },
        boundaryUpdates: { type: Type.BOOLEAN },
        finalIndex: { type: Type.BOOLEAN },
        midCount: { type: Type.BOOLEAN },
      },
      required: [
        "initialBounds",
        "midSequence",
        "boundaryUpdates",
        "finalIndex",
        "midCount",
      ],
    },
    intent: {
      type: Type.STRING,
      enum: ["answer", "off_topic", "empty", "injection", "show_solution"],
    },
    misconception: {
      type: Type.STRING,
      enum: [
        "LINEAR_SCAN",
        "WRONG_MID",
        "WRONG_UPDATE",
        "MISSING_STEPS",
        "COUNT_WRONG",
        "NONE",
      ],
    },
    answerOnly: { type: Type.BOOLEAN },
    missingInfo: { type: Type.STRING },
    observedGap: { type: Type.STRING },
    evidenceSummary: { type: Type.STRING },
  },
  required: [
    "rubric",
    "intent",
    "misconception",
    "answerOnly",
    "missingInfo",
    "observedGap",
    "evidenceSummary",
  ],
};

/**
 * Structured JSON schema for the end-of-run summary generator.
 */
export const SUMMARY_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    whyLabel: {
      type: Type.STRING,
      description:
        "One concise second-person sentence explaining why the understanding label was assigned based on evidence.",
    },
    nextStep: {
      type: Type.STRING,
      description:
        "One personalised next-step recommendation grounded in the Binary Search Concept Card.",
    },
  },
  required: ["whyLabel", "nextStep"],
};
