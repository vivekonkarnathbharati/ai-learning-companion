"use client";

import { useEffect, useRef } from "react";
import { Award, RotateCcw } from "lucide-react";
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
 * End-of-run understanding summary card. Moves keyboard focus here on mount.
 */
export function SummaryCard({ summary, onReset }: SummaryCardProps) {
  const cardRef = useRef<HTMLElement>(null);

  useEffect(() => {
    cardRef.current?.focus();
  }, []);

  return (
    <section
      ref={cardRef}
      tabIndex={-1}
      aria-label="Understanding summary"
      className="rounded-xl border border-slate-700 bg-slate-900 p-5 shadow-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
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

      <p className="mt-3 text-sm text-slate-200">{summary.explanation}</p>

      {summary.workedSolution && (
        <div className="mt-4 rounded-lg border border-slate-800 bg-slate-950 p-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Worked Solution
          </h3>
          <pre className="mt-1.5 whitespace-pre-wrap font-mono text-xs text-slate-200">
            {summary.workedSolution}
          </pre>
        </div>
      )}

      <div className="mt-4 rounded-lg border border-indigo-500/20 bg-indigo-500/10 p-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-indigo-300">
          Recommended Next Step
        </h3>
        <p className="mt-1 text-sm text-slate-200">{summary.nextStep}</p>
      </div>

      <button
        type="button"
        onClick={onReset}
        className="mt-4 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
      >
        <RotateCcw className="h-4 w-4" aria-hidden="true" />
        Start New Run
      </button>
    </section>
  );
}
