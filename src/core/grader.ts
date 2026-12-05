import { PRACTICE_TRACE } from "./binarySearch";
import { PRACTICE_ARRAY } from "./concept";
import type {
  EvidenceLedgerItem,
  ExtractedEvidence,
  HintFocus,
  LearnerClaims,
  MisconceptionType,
  RubricChecks,
} from "./types";

const ARRAY_INDEX_MAP = new Map<number, number>(
  PRACTICE_ARRAY.map((val, idx) => [val, idx])
);

const REF_MIDS: readonly number[] = PRACTICE_TRACE.steps.map((s) => s.mid);

const REF_UPDATES: ReadonlyArray<{ variable: "low" | "high"; newValue: number }> =
  PRACTICE_TRACE.steps
    .filter((s) => !s.found)
    .map((s) =>
      s.nextLow !== s.low
        ? { variable: "low" as const, newValue: s.nextLow }
        : { variable: "high" as const, newValue: s.nextHigh }
    );

const REF_UPDATE_KEYS = new Set<string>(
  REF_UPDATES.map((u) => `${u.variable}:${u.newValue}`)
);

const sameSequence = (a: readonly number[], b: readonly number[]): boolean =>
  a.length === b.length && a.every((v, i) => v === b[i]);

/** Deterministic grading result computed from extracted learner claims. */
export interface GradeResult {
  rubric: RubricChecks;
  misconception: MisconceptionType;
  hintFocus: HintFocus;
}

/**
 * Deterministically grades extracted learner claims against the precomputed
 * Binary Search execution trace using O(1) index and update lookups.
 *
 * @param c - Claims extracted from all learner messages in the run.
 * @returns Rubric booleans, diagnosed misconception, and targeted hint focus.
 */
export function gradeClaims(c: LearnerClaims): GradeResult {
  const fromValues: number[] = [];
  for (const val of c.midValues) {
    const idx = ARRAY_INDEX_MAP.get(val);
    if (idx !== undefined) fromValues.push(idx);
  }
  const mids = c.mids.length > 0 ? c.mids : fromValues;

  const updateKeys = new Set<string>(
    c.updates.map((u) => `${u.variable}:${u.newValue}`)
  );

  const midSequence = sameSequence(mids, REF_MIDS);
  let boundaryUpdates = true;
  for (const key of REF_UPDATE_KEYS) {
    if (!updateKeys.has(key)) {
      boundaryUpdates = false;
      break;
    }
  }

  const finalIndex = c.finalIndex === PRACTICE_TRACE.finalIndex;
  const midCount = c.inspectedCount === PRACTICE_TRACE.inspectedCount;
  const initialBounds =
    (c.initialLow === PRACTICE_TRACE.initialLow &&
      c.initialHigh === PRACTICE_TRACE.initialHigh) ||
    mids[0] === REF_MIDS[0];

  const prefixOk = mids.length > 0 && mids.every((m, i) => m === REF_MIDS[i]);
  const wrongUpdate = c.updates.some(
    (u) => !REF_UPDATE_KEYS.has(`${u.variable}:${u.newValue}`)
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
    : mids.length > 0 && mids[0] !== REF_MIDS[0]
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
        : mids.length < REF_MIDS.length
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

function isVerbatimQuote(quote: string, transcriptLower: string): boolean {
  const trimmed = quote.trim();
  return (
    trimmed.length > 0 &&
    trimmed.length <= 160 &&
    transcriptLower.includes(trimmed.toLowerCase())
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
  const transcriptLower = learnerTranscript.toLowerCase();
  const entries = [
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
      e.shown && isVerbatimQuote(e.quote, transcriptLower)
        ? e.quote.trim()
        : undefined,
  }));
}
