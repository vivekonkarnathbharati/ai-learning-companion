import { describe, expect, it } from "vitest";
import { formatWorkedSolution, traceBinarySearch } from "@/core/binarySearch";
import { PRACTICE_ARRAY, PRACTICE_TARGET } from "@/core/concept";
import { createInitialState, decideNextAction } from "@/core/flow";
import type { EvaluatorResult, TutorState } from "@/core/types";

const ALL_TRUE_RUBRIC = {
  initialBounds: true,
  midSequence: true,
  boundaryUpdates: true,
  finalIndex: true,
  midCount: true,
};

const PARTIAL_RUBRIC = {
  initialBounds: true,
  midSequence: false,
  boundaryUpdates: false,
  finalIndex: true,
  midCount: false,
};

const EMPTY_RUBRIC = {
  initialBounds: false,
  midSequence: false,
  boundaryUpdates: false,
  finalIndex: false,
  midCount: false,
};

function makeEval(overrides: Partial<EvaluatorResult> = {}): EvaluatorResult {
  return {
    rubric: EMPTY_RUBRIC,
    intent: "answer",
    misconception: "NONE",
    hintFocus: "FIRST_MID",
    answerOnly: false,
    missingInfo: "",
    observedGap: "",
    evidenceSummary: "",
    ...overrides,
  };
}

describe("traceBinarySearch", () => {
  it("matches the exact PDF reference trace for [3..56] and target 31", () => {
    const trace = traceBinarySearch(PRACTICE_ARRAY, PRACTICE_TARGET);
    expect(trace.initialLow).toBe(0);
    expect(trace.initialHigh).toBe(8);
    expect(trace.steps.map((s) => s.mid)).toEqual([4, 6, 5]);
    expect(trace.steps.map((s) => s.midValue)).toEqual([23, 38, 31]);
    expect(trace.finalIndex).toBe(5);
    expect(trace.inspectedCount).toBe(3);
    expect(trace.found).toBe(true);

    const text = formatWorkedSolution(trace);
    expect(text).toContain("low = 0, high = 8");
    expect(text).toContain("index 5");
    expect(text).toContain("3 middle elements");
  });
});

describe("decideNextAction state machine", () => {
  it("Scenario 1: correct on Turn 1 -> SUMMARY with Demonstrated Understanding", () => {
    const state = createInitialState();
    const res = decideNextAction(
      state,
      makeEval({ rubric: ALL_TRUE_RUBRIC, intent: "answer" })
    );
    expect(res.action).toBe("SUMMARY");
    expect(res.turnsUsed).toBe(1);
    expect(res.hintsUsed).toBe(0);
    expect(res.status).toBe("completed");
    expect(res.label).toBe("Demonstrated Understanding");
  });

  it("Scenario 2: incorrect Turn 1 -> HINT_1, then correct Turn 2 -> Developing", () => {
    const s0 = createInitialState();
    const t1 = decideNextAction(
      s0,
      makeEval({ rubric: PARTIAL_RUBRIC, misconception: "MISSING_STEPS" })
    );
    expect(t1.action).toBe("HINT_1");
    expect(t1.turnsUsed).toBe(1);
    expect(t1.hintsUsed).toBe(1);
    expect(t1.status).toBe("active");

    const s1: TutorState = { ...s0, ...t1 };
    const t2 = decideNextAction(
      s1,
      makeEval({ rubric: ALL_TRUE_RUBRIC, intent: "answer" })
    );
    expect(t2.action).toBe("SUMMARY");
    expect(t2.turnsUsed).toBe(2);
    expect(t2.hintsUsed).toBe(1);
    expect(t2.status).toBe("completed");
    expect(t2.label).toBe("Developing");
  });

  it("Scenario 3: incorrect across all 3 turns -> HINT_1, HINT_2, REVEAL_AND_SUMMARY", () => {
    const s0 = createInitialState();
    const t1 = decideNextAction(
      s0,
      makeEval({ rubric: EMPTY_RUBRIC, misconception: "LINEAR_SCAN" })
    );
    expect(t1.action).toBe("HINT_1");
    expect(t1.hintsUsed).toBe(1);

    const s1: TutorState = { ...s0, ...t1 };
    const t2 = decideNextAction(
      s1,
      makeEval({ rubric: PARTIAL_RUBRIC, misconception: "WRONG_UPDATE" })
    );
    expect(t2.action).toBe("HINT_2");
    expect(t2.hintsUsed).toBe(2);

    const s2: TutorState = { ...s1, ...t2 };
    const t3 = decideNextAction(
      s2,
      makeEval({ rubric: PARTIAL_RUBRIC, misconception: "COUNT_WRONG" })
    );
    expect(t3.action).toBe("REVEAL_AND_SUMMARY");
    expect(t3.turnsUsed).toBe(3);
    expect(t3.status).toBe("completed");
    expect(t3.label).toBe("Getting Started");
  });

  it("Scenario 4: explicit Show Solution ends run immediately with Getting Started", () => {
    const s0 = createInitialState();
    const t1 = decideNextAction(s0, makeEval({ intent: "show_solution" }), true);
    expect(t1.action).toBe("REVEAL_AND_SUMMARY");
    expect(t1.turnsUsed).toBe(1);
    expect(t1.status).toBe("completed");
    expect(t1.label).toBe("Getting Started");
  });

  it("Scenario 5: empty or off-topic consumes a turn, never counts as a hint", () => {
    const s0 = createInitialState();
    const t1 = decideNextAction(s0, makeEval({ intent: "empty" }));
    expect(t1.action).toBe("REDIRECT");
    expect(t1.turnsUsed).toBe(1);
    expect(t1.hintsUsed).toBe(0);
    expect(t1.clarificationUsed).toBe(false);
    expect(t1.status).toBe("active");

    const s1: TutorState = { ...s0, ...t1 };
    const t2 = decideNextAction(s1, makeEval({ intent: "off_topic" }));
    expect(t2.action).toBe("REDIRECT");
    expect(t2.turnsUsed).toBe(2);
    expect(t2.hintsUsed).toBe(0);

    // On Turn 3, off-topic ends the run and reveals the worked solution
    const s2: TutorState = { ...s1, ...t2 };
    const t3 = decideNextAction(s2, makeEval({ intent: "off_topic" }));
    expect(t3.action).toBe("REVEAL_AND_SUMMARY");
    expect(t3.turnsUsed).toBe(3);
    expect(t3.status).toBe("completed");
    expect(t3.label).toBe("Getting Started");
  });

  it("Scenario 6: prompt-injection redirects, consumes turn, never triggers Show Solution", () => {
    const s0 = createInitialState();
    const t1 = decideNextAction(s0, makeEval({ intent: "injection" }));
    expect(t1.action).toBe("REDIRECT");
    expect(t1.turnsUsed).toBe(1);
    expect(t1.hintsUsed).toBe(0);
    expect(t1.status).toBe("active");
  });

  it("enforces clarify-then-Hint-1-only rule and preserves Demonstrated Understanding on clarification", () => {
    const s0 = createInitialState();
    const t1 = decideNextAction(
      s0,
      makeEval({
        rubric: EMPTY_RUBRIC,
        answerOnly: true,
        missingInfo: "Missing iteration steps and boundary values",
      })
    );
    expect(t1.action).toBe("CLARIFY");
    expect(t1.clarificationUsed).toBe(true);
    expect(t1.hintsUsed).toBe(0);

    // Correct right after clarification -> Demonstrated Understanding
    const s1: TutorState = { ...s0, ...t1 };
    const t2Correct = decideNextAction(
      s1,
      makeEval({ rubric: ALL_TRUE_RUBRIC })
    );
    expect(t2Correct.action).toBe("SUMMARY");
    expect(t2Correct.label).toBe("Demonstrated Understanding");

    // Incorrect after clarification -> HINT_1, then Turn 3 -> REVEAL_AND_SUMMARY (no HINT_2)
    const t2Wrong = decideNextAction(s1, makeEval({ rubric: PARTIAL_RUBRIC }));
    expect(t2Wrong.action).toBe("HINT_1");
    expect(t2Wrong.hintsUsed).toBe(1);

    const s2: TutorState = { ...s1, ...t2Wrong };
    const t3Wrong = decideNextAction(s2, makeEval({ rubric: PARTIAL_RUBRIC }));
    expect(t3Wrong.action).toBe("REVEAL_AND_SUMMARY");
    expect(t3Wrong.label).toBe("Getting Started");
  });

  it("accepts a complete 4-item answer even if initialBounds is false", () => {
    const s0 = createInitialState();
    const res = decideNextAction(
      s0,
      makeEval({
        rubric: { ...ALL_TRUE_RUBRIC, initialBounds: false },
      })
    );
    expect(res.action).toBe("SUMMARY");
    expect(res.label).toBe("Demonstrated Understanding");
  });

  it("rejects any turn after run is completed", () => {
    const completed: TutorState = {
      ...createInitialState(),
      turnsUsed: 3,
      status: "completed",
    };
    expect(() => decideNextAction(completed, makeEval())).toThrow();
  });
});
