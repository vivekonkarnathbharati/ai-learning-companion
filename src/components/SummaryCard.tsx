"use client";

import { memo, useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Award,
  Check,
  CheckCircle2,
  Circle,
  Copy,
  RotateCcw,
} from "lucide-react";
import { PRACTICE_TRACE } from "@/core/binarySearch";
import { PRACTICE_TARGET } from "@/core/concept";
import type { SummaryData, UnderstandingLabel } from "@/core/types";
import { TraceStepper } from "./TraceStepper";

interface SummaryCardProps {
  summary: SummaryData;
  onReset: () => void;
}

const LABEL_STYLES: Record<UnderstandingLabel, string> = {
  "Demonstrated Understanding":
    "border-emerald-400/40 bg-emerald-400/15 text-emerald-200 shadow-[0_0_28px_-6px_rgb(52_211_153/0.6)]",
  Developing:
    "border-amber-400/40 bg-amber-400/15 text-amber-200 shadow-[0_0_28px_-6px_rgb(251_191_36/0.6)]",
  "Getting Started":
    "border-sky-400/40 bg-sky-400/15 text-sky-200 shadow-[0_0_28px_-6px_rgb(56_189_248/0.6)]",
};

const LADDER_RUNGS: readonly UnderstandingLabel[] = [
  "Getting Started",
  "Developing",
  "Demonstrated Understanding",
];

function BinaryWorkedTraceTable() {
  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left font-mono text-xs text-fg-1">
          <caption className="sr-only">
            Step-by-step Binary Search trace locating target {PRACTICE_TARGET}
          </caption>
          <thead>
            <tr className="border-b border-line text-fg-3">
              <th scope="col" className="px-2 py-2">Iter</th>
              <th scope="col" className="px-2 py-2">Low</th>
              <th scope="col" className="px-2 py-2">High</th>
              <th scope="col" className="px-2 py-2">Mid</th>
              <th scope="col" className="px-2 py-2">Array[Mid]</th>
              <th scope="col" className="px-2 py-2">Decision</th>
            </tr>
          </thead>
          <tbody>
            {PRACTICE_TRACE.steps.map((s) => (
              <tr key={s.iteration} className="border-b border-line/60">
                <td className="px-2 py-2">{s.iteration}</td>
                <td className="px-2 py-2">{s.low}</td>
                <td className="px-2 py-2">{s.high}</td>
                <td className="px-2 py-2 font-bold text-brand-300">{s.mid}</td>
                <td className="px-2 py-2">{s.midValue}</td>
                <td className="px-2 py-2 font-sans text-fg-2">{s.decision}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-fg-2">
        Target:{" "}
        <span className="font-mono font-bold text-cyan-glow">
          {PRACTICE_TRACE.target}
        </span>{" "}
        · Found at index:{" "}
        <span className="font-mono font-bold text-fg-1">
          {PRACTICE_TRACE.finalIndex}
        </span>{" "}
        · Middle elements inspected:{" "}
        <span className="font-mono font-bold text-fg-1">
          {PRACTICE_TRACE.inspectedCount}
        </span>
      </p>
    </>
  );
}

/**
 * Memoized end-of-run SummaryHero displaying the prescribed understanding ladder,
 * verified evidence ledger, worked-solution table, post-run stepper, and next step.
 */
export const SummaryCard = memo(function SummaryCard({
  summary,
  onReset,
}: SummaryCardProps) {
  const cardRef = useRef<HTMLElement>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    cardRef.current?.focus();
  }, []);

  const handleCopySolution = useCallback(async (): Promise<void> => {
    if (!summary.workedSolution || !navigator.clipboard?.writeText) return;
    try {
      await navigator.clipboard.writeText(summary.workedSolution);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked in restricted browser context
    }
  }, [summary.workedSolution]);

  return (
    <section
      ref={cardRef}
      tabIndex={-1}
      aria-label="Understanding summary"
      className="glass space-y-5 rounded-2xl p-6 focus:outline-none forced-colors:border-[CanvasText] motion-safe:animate-rise"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Award className="h-5 w-5 text-brand-300" aria-hidden="true" />
          <h2 className="font-display text-lg font-semibold text-fg-1">
            Understanding Summary
          </h2>
        </div>
        <span
          data-testid="understanding-label"
          className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold ${LABEL_STYLES[summary.label]}`}
        >
          <Award className="h-3.5 w-3.5" aria-hidden="true" />
          {summary.label}
        </span>
      </div>

      <ol
        aria-label="Understanding level scale"
        className="grid grid-cols-1 gap-2 sm:grid-cols-3"
      >
        {LADDER_RUNGS.map((rung) => {
          const achieved = rung === summary.label;
          return (
            <li
              key={rung}
              aria-current={achieved ? "step" : undefined}
              className={`rounded-xl border px-3 py-2 text-center text-xs font-medium forced-colors:border-[CanvasText] ${
                achieved
                  ? LABEL_STYLES[rung]
                  : "border-line bg-white/[0.02] text-fg-3 opacity-60"
              }`}
            >
              {rung}
            </li>
          );
        })}
      </ol>

      <div className="rounded-xl border border-line bg-ink-900/60 p-3.5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-fg-3">
          Why this label
        </h3>
        <p className="mt-1.5 text-sm leading-relaxed text-fg-1">
          {summary.explanation}
        </p>
      </div>

      {summary.evidenceLedger && summary.evidenceLedger.length > 0 && (
        <div className="space-y-2 rounded-xl border border-line bg-ink-900/50 p-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-fg-3">
            What you showed
          </h3>
          <ul className="space-y-2 text-xs">
            {summary.evidenceLedger.map((entry) => (
              <li key={entry.item} className="flex items-start gap-2">
                {entry.shown ? (
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400"
                    aria-hidden="true"
                  />
                ) : (
                  <Circle
                    className="mt-0.5 h-4 w-4 shrink-0 text-fg-3"
                    aria-hidden="true"
                  />
                )}
                <div>
                  <span
                    className={
                      entry.shown ? "font-medium text-fg-1" : "text-fg-3"
                    }
                  >
                    {entry.shown ? "Shown" : "Not yet shown"}: {entry.item}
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
        <div className="space-y-3 rounded-xl border border-line bg-ink-900/70 p-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-fg-3">
              Worked Solution
            </h3>
            {summary.isCustomTopic && (
              <button
                type="button"
                onClick={() => void handleCopySolution()}
                aria-label="Copy worked solution"
                className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-line bg-white/[0.04] px-2.5 py-1 text-xs font-medium text-fg-2 transition hover:bg-white/[0.08] hover:text-fg-1"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {copied ? "Copied" : "Copy"}
              </button>
            )}
          </div>
          {summary.isCustomTopic ? (
            <pre className="overflow-x-auto whitespace-pre-wrap font-mono text-xs leading-relaxed text-fg-1">
              {summary.workedSolution}
            </pre>
          ) : (
            <BinaryWorkedTraceTable />
          )}
        </div>
      )}

      {!summary.isCustomTopic && <TraceStepper />}

      <div className="rounded-xl border border-cyan-glow/30 bg-cyan-glow/10 p-4">
        <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-cyan-glow">
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          Recommended next step
        </h3>
        <p className="mt-1.5 text-sm leading-relaxed text-fg-1">
          {summary.nextStep}
        </p>
      </div>

      <button
        type="button"
        onClick={onReset}
        className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-linear-to-r from-brand-500 to-violet-glow px-5 py-2.5 text-sm font-semibold text-white shadow-[0_8px_30px_-8px_rgb(99_102_241/0.8)] transition hover:brightness-110"
      >
        <RotateCcw className="h-4 w-4" aria-hidden="true" />
        Start New Run
      </button>
    </section>
  );
});
