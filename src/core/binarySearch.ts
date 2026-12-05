/**
 * Grounded Binary Search tracer used to compute the exact reference solution
 * programmatically rather than hard-coding text.
 */

import { PRACTICE_ARRAY, PRACTICE_TARGET } from "./concept";

/** Single iteration record of an iterative Binary Search execution. */
export interface BinarySearchStep {
  iteration: number;
  low: number;
  high: number;
  mid: number;
  midValue: number;
  decision: string;
  nextLow: number;
  nextHigh: number;
  found: boolean;
}

/** Complete execution trace of Binary Search on a sorted array. */
export interface BinarySearchTrace {
  array: readonly number[];
  target: number;
  initialLow: number;
  initialHigh: number;
  steps: BinarySearchStep[];
  finalIndex: number;
  inspectedCount: number;
  found: boolean;
}

/**
 * Executes iterative Binary Search on a sorted ascending array and records
 * every boundary and middle-index transition.
 *
 * @param array - Distinct integers sorted in ascending order.
 * @param target - Value to locate.
 * @returns Full step-by-step trace matching the Concept Card formula.
 */
export function traceBinarySearch(
  array: readonly number[],
  target: number
): BinarySearchTrace {
  let low = 0;
  let high = array.length - 1;
  const initialLow = low;
  const initialHigh = high;
  const steps: BinarySearchStep[] = [];
  let finalIndex = -1;
  let found = false;

  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    const midValue = array[mid];
    const iteration = steps.length + 1;

    if (midValue === target) {
      steps.push({
        iteration,
        low,
        high,
        mid,
        midValue,
        decision: "Target found",
        nextLow: low,
        nextHigh: high,
        found: true,
      });
      finalIndex = mid;
      found = true;
      break;
    }

    if (midValue < target) {
      const nextLow = mid + 1;
      steps.push({
        iteration,
        low,
        high,
        mid,
        midValue,
        decision: `${target} is greater. Set low = ${nextLow}`,
        nextLow,
        nextHigh: high,
        found: false,
      });
      low = nextLow;
    } else {
      const nextHigh = mid - 1;
      steps.push({
        iteration,
        low,
        high,
        mid,
        midValue,
        decision: `${target} is smaller. Set high = ${nextHigh}`,
        nextLow: low,
        nextHigh,
        found: false,
      });
      high = nextHigh;
    }
  }

  return {
    array,
    target,
    initialLow,
    initialHigh,
    steps,
    finalIndex,
    inspectedCount: steps.length,
    found,
  };
}

/**
 * Formats a computed BinarySearchTrace into a concise worked solution
 * grounded in the Concept Card.
 *
 * @param trace - Trace produced by {@link traceBinarySearch}.
 * @returns Human-readable worked solution string.
 */
export function formatWorkedSolution(trace: BinarySearchTrace): string {
  const lines = [
    `Initial bounds: low = ${trace.initialLow}, high = ${trace.initialHigh}.`,
    ...trace.steps.map(
      (s) =>
        `Iteration ${s.iteration}: low = ${s.low}, high = ${s.high}, mid = floor((${s.low} + ${s.high}) / 2) = ${s.mid}, array[${s.mid}] = ${s.midValue} -> ${s.decision}.`
    ),
    trace.found
      ? `Final result: Target ${trace.target} found at index ${trace.finalIndex} after inspecting ${trace.inspectedCount} middle elements.`
      : `Final result: Target ${trace.target} is not present (inspected ${trace.inspectedCount} middle elements).`,
  ];
  return lines.join("\n");
}

/** Precomputed execution trace for the mandatory Concept Card problem. */
export const PRACTICE_TRACE: BinarySearchTrace = traceBinarySearch(
  PRACTICE_ARRAY,
  PRACTICE_TARGET
);

/** Precomputed worked solution string for the mandatory Concept Card problem. */
export const PRACTICE_WORKED_SOLUTION: string =
  formatWorkedSolution(PRACTICE_TRACE);
