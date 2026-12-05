import { describe, expect, it } from "vitest";
import { buildVerifiedEvidenceLedger, gradeClaims } from "@/core/grader";

describe("gradeClaims deterministic grader", () => {
  it("marks full PDF answer complete even if initialBounds is inferred from first mid", () => {
    const res = gradeClaims({
      initialLow: null,
      initialHigh: null,
      mids: [4, 6, 5],
      midValues: [23, 38, 31],
      updates: [
        { variable: "low", newValue: 5 },
        { variable: "high", newValue: 5 },
      ],
      finalIndex: 5,
      inspectedCount: 3,
      describesLinearScan: false,
    });
    expect(res.rubric.midSequence).toBe(true);
    expect(res.rubric.boundaryUpdates).toBe(true);
    expect(res.rubric.finalIndex).toBe(true);
    expect(res.rubric.midCount).toBe(true);
    expect(res.rubric.initialBounds).toBe(true);
    expect(res.misconception).toBe("NONE");
  });

  it("targets UPDATES on PDF partial sample (mid=4 right, updates missing)", () => {
    const res = gradeClaims({
      initialLow: null,
      initialHigh: null,
      mids: [4],
      midValues: [23],
      updates: [],
      finalIndex: 5,
      inspectedCount: null,
      describesLinearScan: false,
    });
    expect(res.hintFocus).toBe("UPDATES");
    expect(res.misconception).toBe("MISSING_STEPS");
  });

  it("diagnoses LINEAR_SCAN, WRONG_UPDATE, and WRONG_MID accurately", () => {
    const linear = gradeClaims({
      initialLow: null,
      initialHigh: null,
      mids: [0, 1, 2, 3],
      midValues: [],
      updates: [],
      finalIndex: 5,
      inspectedCount: 6,
      describesLinearScan: true,
    });
    expect(linear.misconception).toBe("LINEAR_SCAN");
    expect(linear.hintFocus).toBe("CONCEPT_LINEAR");

    const wrongUpd = gradeClaims({
      initialLow: 0,
      initialHigh: 8,
      mids: [4],
      midValues: [23],
      updates: [{ variable: "low", newValue: 4 }],
      finalIndex: null,
      inspectedCount: null,
      describesLinearScan: false,
    });
    expect(wrongUpd.misconception).toBe("WRONG_UPDATE");

    const wrongMid = gradeClaims({
      initialLow: 0,
      initialHigh: 8,
      mids: [5],
      midValues: [31],
      updates: [],
      finalIndex: 5,
      inspectedCount: 1,
      describesLinearScan: false,
    });
    expect(wrongMid.misconception).toBe("WRONG_MID");
  });

  it("keeps only verbatim learner quotes in evidence ledger", () => {
    const ledger = buildVerifiedEvidenceLedger(
      {
        initialBounds: true,
        midSequence: true,
        boundaryUpdates: false,
        finalIndex: true,
        midCount: false,
      },
      {
        midSequence: "mid 4, then 6, then 5",
        boundaryUpdates: "",
        finalIndex: "hallucinated quote not in transcript",
        midCount: "",
      },
      "I checked mid 4, then 6, then 5 and ended at index 5."
    );
    expect(ledger[0].quote).toBe("mid 4, then 6, then 5");
    expect(ledger[2].quote).toBeUndefined();
  });
});
