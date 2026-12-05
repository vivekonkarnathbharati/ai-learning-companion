"use client";

import { useEffect, useRef, useState } from "react";
import {
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  RotateCcw,
} from "lucide-react";
import { traceBinarySearch } from "@/core/binarySearch";
import { PRACTICE_ARRAY, PRACTICE_TARGET } from "@/core/concept";
import type { SummaryData } from "@/core/types";

interface SummaryCardProps {
  summary: SummaryData;
  onReset: () => void;
}

const LABEL_STYLES: Record<SummaryData["label"], string> = {
  "Demonstrated Understanding":
    "border-emerald-500/40 bg-emerald-500/15 text-emerald-300",
  Developing: "border-amber-500/40 bg-amber-500/15 text-amber-300",
  "Getting Started": "border-sky-500/40 bg-sky-500/15 text-sky-300",
};

/**
 * End-of-run understanding summary card with a verified evidence ledger,
 * worked-solution table, and post-run array trace stepper.
 */
export function SummaryCard({ summary, onReset }: SummaryCardProps) {
  const cardRef = useRef<HTMLElement>(null);
  const trace = traceBinarySearch(PRACTICE_ARRAY, PRACTICE_TARGET);
  const [stepIdx, setStepIdx] = useState(0);
  const currentStep = trace.steps[stepIdx];

  useEffect(() => {
    cardRef.current?.focus();
  }, []);

  return (
    <section
      ref={cardRef}
      tabIndex={-1}
      aria-label="Understanding summary"
      className="space-y-4 rounded-xl border border-slate-700 bg-slate-900 p-5 shadow-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Award className="h-5 w-5 text-indigo-400" aria-hidden="true" />
          <h2 className="text-base font-semibold text-white">
            Understanding Summary
          </h2>
        </div>
        <span
          className={`rounded-full border px-3 py-1 text-xs font-semibold ${LABEL_STYLES[summary.label]}`}
        >
          {summary.label}
        </span>
      </div>

      <p className="text-sm text-slate-200">{summary.explanation}</p>

      {summary.evidenceLedger && summary.evidenceLedger.length > 0 && (
        <div className="space-y-2 rounded-lg border border-slate-800 bg-slate-950/60 p-3.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Verified Evidence From Your Responses
          </h3>
          <ul className="space-y-1.5 text-xs">
            {summary.evidenceLedger.map((entry) => (
              <li key={entry.item} className="flex items-start gap-2">
                {entry.shown ? (
                  <CheckCircle2
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400"
                    aria-hidden="true"
                  />
                ) : (
                  <Circle
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500"
                    aria-hidden="true"
                  />
                )}
                <div>
                  <span
                    className={
                      entry.shown ? "font-medium text-slate-100" : "text-slate-400"
                    }
                  >
                    {entry.shown ? "What you showed" : "Not yet shown"}:{" "}
                    {entry.item}
                  </span>
                  {entry.quote && (
                    <span className="ml-1.5 font-mono text-emerald-300">
                      &ldquo;{entry.quote}&rdquo;
                    </span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {summary.workedSolution && (
        <div className="space-y-3 rounded-lg border border-slate-800 bg-slate-950 p-3.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Worked Solution
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left font-mono text-xs text-slate-200">
              <thead>
                <tr className="border-b border-slate-800 text-slate-300">
                  <th className="px-2 py-1.5">Iter</th>
                  <th className="px-2 py-1.5">Low</th>
                  <th className="px-2 py-1.5">High</th>
                  <th className="px-2 py-1.5">Mid</th>
                  <th className="px-2 py-1.5">Array[Mid]</th>
                  <th className="px-2 py-1.5">Decision</th>
                </tr>
              </thead>
              <tbody>
                {trace.steps.map((s) => (
                  <tr key={s.iteration} className="border-b border-slate-800/60">
                    <td className="px-2 py-1.5">{s.iteration}</td>
                    <td className="px-2 py-1.5">{s.low}</td>
                    <td className="px-2 py-1.5">{s.high}</td>
                    <td className="px-2 py-1.5 font-bold text-indigo-300">
                      {s.mid}
                    </td>
                    <td className="px-2 py-1.5">{s.midValue}</td>
                    <td className="px-2 py-1.5 font-sans text-slate-200">
                      {s.decision}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-slate-300">
            Target: <span className="font-mono font-bold">{trace.target}</span>{" "}
            · Found at index:{" "}
            <span className="font-mono font-bold">{trace.finalIndex}</span> ·
            Middle elements inspected:{" "}
            <span className="font-mono font-bold">{trace.inspectedCount}</span>
          </p>
        </div>
      )}

      {/* Post-run interactive trace stepper (only shown after run ends) */}
      <div className="space-y-2.5 rounded-lg border border-slate-800 bg-slate-950/70 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Post-Run Trace Stepper (Iteration {currentStep.iteration} of{" "}
            {trace.steps.length})
          </h3>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
              disabled={stepIdx === 0}
              aria-label="Previous iteration"
              className="inline-flex min-h-[36px] items-center gap-1 rounded border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs text-slate-200 hover:bg-slate-700 disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Prev
            </button>
            <button
              type="button"
              onClick={() =>
                setStepIdx((i) => Math.min(trace.steps.length - 1, i + 1))
              }
              disabled={stepIdx === trace.steps.length - 1}
              aria-label="Next iteration"
              className="inline-flex min-h-[36px] items-center gap-1 rounded border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs text-slate-200 hover:bg-slate-700 disabled:opacity-40"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-9">
          {PRACTICE_ARRAY.map((val, idx) => {
            const inRange = idx >= currentStep.low && idx <= currentStep.high;
            const isMid = idx === currentStep.mid;
            return (
              <div
                key={idx}
                className={`flex flex-col items-center rounded border px-1.5 py-1.5 text-xs ${
                  isMid
                    ? "border-indigo-400 bg-indigo-500/20 text-white"
                    : inRange
                      ? "border-slate-700 bg-slate-900 text-slate-200"
                      : "border-slate-800/60 bg-slate-950 text-slate-500 opacity-50"
                }`}
              >
                <span className="font-mono font-bold">{val}</span>
                <span className="font-mono text-xs">
                  {isMid
                    ? "mid"
                    : idx === currentStep.low
                      ? "low"
                      : idx === currentStep.high
                        ? "high"
                        : `[${idx}]`}
                </span>
              </div>
            );
          })}
        </div>
        <p aria-live="polite" className="text-xs text-slate-200">
          Iteration {currentStep.iteration}: low = {currentStep.low}, high ={" "}
          {currentStep.high}, mid = {currentStep.mid} (array[{currentStep.mid}]
          = {currentStep.midValue}) → {currentStep.decision}.
        </p>
      </div>

      <div className="rounded-lg border border-indigo-500/20 bg-indigo-500/10 p-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-indigo-300">
          Recommended Next Step
        </h3>
        <p className="mt-1 text-sm text-slate-200">{summary.nextStep}</p>
      </div>

      <button
        type="button"
        onClick={onReset}
        className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
      >
        <RotateCcw className="h-4 w-4" aria-hidden="true" />
        Start New Run
      </button>
    </section>
  );
}
