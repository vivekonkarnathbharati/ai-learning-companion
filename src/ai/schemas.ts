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
            "True ONLY if the learner correctly stated initial low = 0 and high = 8 (or equivalent first/last index).",
        },
        midSequence: {
          type: Type.BOOLEAN,
          description:
            "True ONLY if the learner correctly traced mid indices 4, 6, 5 with corresponding values 23, 38, 31.",
        },
        boundaryUpdates: {
          type: Type.BOOLEAN,
          description:
            "True ONLY if the boundary updates are correct (low = 5, then high = 5); wrong or vague gives false.",
        },
        finalIndex: {
          type: Type.BOOLEAN,
          description: "True ONLY if the learner identified final index 5.",
        },
        midCount: {
          type: Type.BOOLEAN,
          description:
            "True ONLY if the learner stated 3 middle elements were inspected.",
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
    answerOnly: {
      type: Type.BOOLEAN,
      description:
        "True ONLY when the learner gave a bare conclusion (e.g. 'index 5') or minimal ambiguous statement with no steps and no wrong concept.",
    },
    missingInfo: {
      type: Type.STRING,
      description:
        "Brief note on what essential info is missing if answerOnly is true; empty string otherwise.",
    },
    observedGap: {
      type: Type.STRING,
      description:
        "Concise description of the learner's conceptual gap, or empty string if none.",
    },
    evidenceSummary: {
      type: Type.STRING,
      description:
        "Brief second-person evidence summary of what the learner demonstrated.",
    },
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
