import { traceBinarySearch } from "./binarySearch";
import { PRACTICE_ARRAY, PRACTICE_TARGET } from "./concept";
import type {
  EvidenceLedgerItem,
  ExtractedEvidence,
  HintFocus,
  LearnerClaims,
  MisconceptionType,
  RubricChecks,
} from "./types";

const same = (a: readonly number[], b: readonly number[]): boolean =>
  a.length === b.length && a.every((v, i) => v === b[i]);

/** Deterministic grading result computed from extracted learner claims. */
export interface GradeResult {
  rubric: RubricChecks;
  misconception: MisconceptionType;
  hintFocus: HintFocus;
}

/**
 * Deterministically grades extracted learner numbers/claims against the real
 * Binary Search execution trace—the model extracts, the code grades.
 *
 * @param c - Claims extracted from all learner messages in the run.
 * @returns Rubric booleans, diagnosed misconception, and targeted hint focus.
 */
export function gradeClaims(c: LearnerClaims): GradeResult {
  const t = traceBinarySearch(PRACTICE_ARRAY, PRACTICE_TARGET);
  const refMids = t.steps.map((s) => s.mid);
  const refUpd = t.steps
    .filter((s) => !s.found)
    .map((s) =>
      s.nextLow !== s.low
        ? { variable: "low" as const, newValue: s.nextLow }
        : { variable: "high" as const, newValue: s.nextHigh }
    );

  const fromValues = c.midValues
    .map((v) => PRACTICE_ARRAY.indexOf(v))
    .filter((i) => i >= 0);
  const mids = c.mids.length > 0 ? c.mids : fromValues;

  const midSequence = same(mids, refMids);
  const boundaryUpdates = refUpd.every((r) =>
    c.updates.some(
      (u) => u.variable === r.variable && u.newValue === r.newValue
    )
  );
  const finalIndex = c.finalIndex === t.finalIndex;
  const midCount = c.inspectedCount === t.inspectedCount;
  const initialBounds =
    (c.initialLow === t.initialLow && c.initialHigh === t.initialHigh) ||
    mids[0] === refMids[0];

  const prefixOk = mids.length > 0 && mids.every((m, i) => m === refMids[i]);
  const wrongUpdate = c.updates.some(
    (u) => !refUpd.some((r) => r.variable === u.variable && r.newValue === u.newValue)
  );
  const linear =
    c.describesLinearScan ||
    (mids.length >= 3 && mids.every((m, i) => m === i));

  const noStepsAttempted =
    mids.length === 0 &&
    c.updates.length === 0 &&
    c.inspectedCount === null &&
    !linear;

  const misconception: MisconceptionType = linear
    ? "LINEAR_SCAN"
    : mids.length > 0 && mids[0] !== refMids[0]
      ? "WRONG_MID"
      : wrongUpdate
        ? "WRONG_UPDATE"
        : c.inspectedCount !== null && !midCount && finalIndex
          ? "COUNT_WRONG"
          : (midSequence && boundaryUpdates && finalIndex && midCount) ||
              noStepsAttempted
            ? "NONE"
            : "MISSING_STEPS";

  const hintFocus: HintFocus = linear
    ? "CONCEPT_LINEAR"
    : !prefixOk
      ? "FIRST_MID"
      : !boundaryUpdates
        ? "UPDATES"
        : mids.length < refMids.length
          ? "REMAINING_ITERATIONS"
          : !finalIndex
            ? "FINAL_INDEX"
            : "COUNT";

  return {
    rubric: {
      initialBounds,
      midSequence,
      boundaryUpdates,
      finalIndex,
      midCount,
    },
    misconception,
    hintFocus,
  };
}

function isVerbatimQuote(quote: string, transcript: string): boolean {
  const trimmed = quote.trim();
  return (
    trimmed.length > 0 &&
    trimmed.length <= 160 &&
    transcript.toLowerCase().includes(trimmed.toLowerCase())
  );
}

/**
 * Builds a post-run evidence ledger containing only verbatim quotes verified
 * against what the learner actually wrote.
 */
export function buildVerifiedEvidenceLedger(
  rubric: RubricChecks,
  evidence: ExtractedEvidence,
  learnerTranscript: string
): EvidenceLedgerItem[] {
  const entries: Array<{
    item: string;
    shown: boolean;
    quote: string;
  }> = [
    {
      item: "Mid sequence (4, 6, 5)",
      shown: rubric.midSequence,
      quote: evidence.midSequence,
    },
    {
      item: "Boundary updates (low = 5, high = 5)",
      shown: rubric.boundaryUpdates,
      quote: evidence.boundaryUpdates,
    },
    {
      item: "Final index (5)",
      shown: rubric.finalIndex,
      quote: evidence.finalIndex,
    },
    {
      item: "Middle elements inspected (3)",
      shown: rubric.midCount,
      quote: evidence.midCount,
    },
  ];

  return entries.map((e) => ({
    item: e.item,
    shown: e.shown,
    quote:
      e.shown && isVerbatimQuote(e.quote, learnerTranscript)
        ? e.quote.trim()
        : undefined,
  }));
}
