import { Type, type Schema } from "@google/genai";

/**
 * Structured JSON schema for the Gemini Evaluator call.
 * Forces boolean rubric checks so the application state machine decides.
 */
export const EVALUATOR_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    rubric: {
      type: Type.OBJECT,
      properties: {
        initialBounds: {
          type: Type.BOOLEAN,
          description:
            "True if learner stated initial low = 0 and high = 8 (or equivalent).",
        },
        midSequence: {
          type: Type.BOOLEAN,
          description:
            "True if learner traced mid indices 4, 6, 5 with corresponding values 23, 38, 31.",
        },
        boundaryUpdates: {
          type: Type.BOOLEAN,
          description:
            "True if learner explained how low or high updates after each comparison.",
        },
        finalIndex: {
          type: Type.BOOLEAN,
          description: "True if learner identified final index 5.",
        },
        midCount: {
          type: Type.BOOLEAN,
          description:
            "True if learner stated 3 middle elements were inspected.",
        },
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
    missingInfo: {
      type: Type.STRING,
      description:
        "Brief note on what essential info is missing if Turn 1 needs a neutral clarifying question; empty string otherwise.",
    },
    observedGap: {
      type: Type.STRING,
      description:
        "Concise description of the learner's conceptual gap, or empty string if none.",
    },
    evidenceSummary: {
      type: Type.STRING,
      description:
        "Brief evidence-based summary of what the learner demonstrated.",
    },
  },
  required: [
    "rubric",
    "intent",
    "misconception",
    "missingInfo",
    "observedGap",
    "evidenceSummary",
  ],
};
