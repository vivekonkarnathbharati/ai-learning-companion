"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Pause,
  Play,
  RotateCcw,
} from "lucide-react";
import { traceBinarySearch } from "@/core/binarySearch";
import { PRACTICE_ARRAY, PRACTICE_TARGET } from "@/core/concept";
import type { SummaryData, UnderstandingLabel } from "@/core/types";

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

/**
 * End-of-run SummaryHero displaying the prescribed understanding ladder,
 * verified verbatim evidence ledger, worked-solution table, interactive
 * post-run trace stepper, and next-step recommendation.
 */
export function SummaryCard({ summary, onReset }: SummaryCardProps) {
  const cardRef = useRef<HTMLElement>(null);
  const trace = traceBinarySearch(PRACTICE_ARRAY, PRACTICE_TARGET);
  const lastStepIdx = trace.steps.length - 1;

  const [stepIdx, setStepIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const currentStep = trace.steps[stepIdx];

  useEffect(() => {
    cardRef.current?.focus();
    if (typeof window !== "undefined" && window.matchMedia) {
      setReducedMotion(
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
      );
    }
  }, []);

  useEffect(() => {
    if (!playing || reducedMotion) return;
    const timer = setInterval(() => {
      setStepIdx((prev) => (prev < lastStepIdx ? prev + 1 : prev));
    }, 1400);
    return () => clearInterval(timer);
  }, [playing, reducedMotion, lastStepIdx]);

  useEffect(() => {
    if (playing && stepIdx >= lastStepIdx) {
      setPlaying(false);
    }
  }, [playing, stepIdx, lastStepIdx]);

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

      {/* Prescribed 3-rung Understanding Ladder (no percentages) */}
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
          <h3 className="text-xs font-semibold uppercase tracking-wider text-fg-3">
            Worked Solution
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left font-mono text-xs text-fg-1">
              <caption className="sr-only">
                Step-by-step Binary Search trace locating target{" "}
                {PRACTICE_TARGET}
              </caption>
              <thead>
                <tr className="border-b border-line text-fg-3">
                  <th scope="col" className="px-2 py-2">
                    Iter
                  </th>
                  <th scope="col" className="px-2 py-2">
                    Low
                  </th>
                  <th scope="col" className="px-2 py-2">
                    High
                  </th>
                  <th scope="col" className="px-2 py-2">
                    Mid
                  </th>
                  <th scope="col" className="px-2 py-2">
                    Array[Mid]
                  </th>
                  <th scope="col" className="px-2 py-2">
                    Decision
                  </th>
                </tr>
              </thead>
              <tbody>
                {trace.steps.map((s) => (
                  <tr key={s.iteration} className="border-b border-line/60">
                    <td className="px-2 py-2">{s.iteration}</td>
                    <td className="px-2 py-2">{s.low}</td>
                    <td className="px-2 py-2">{s.high}</td>
                    <td className="px-2 py-2 font-bold text-brand-300">
                      {s.mid}
                    </td>
                    <td className="px-2 py-2">{s.midValue}</td>
                    <td className="px-2 py-2 font-sans text-fg-2">
                      {s.decision}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-fg-2">
            Target: <span className="font-mono font-bold text-cyan-glow">{trace.target}</span>{" "}
            · Found at index:{" "}
            <span className="font-mono font-bold text-fg-1">{trace.finalIndex}</span>{" "}
            · Middle elements inspected:{" "}
            <span className="font-mono font-bold text-fg-1">{trace.inspectedCount}</span>
          </p>
        </div>
      )}

      {/* Post-run trace stepper with range bar and autoplay */}
      <div className="space-y-3 rounded-xl border border-line bg-ink-900/60 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-fg-3">
            Post-Run Trace Stepper (Iteration {currentStep.iteration} of{" "}
            {trace.steps.length})
          </h3>
          <div className="flex items-center gap-1.5">
            {!reducedMotion && (
              <button
                type="button"
                onClick={() => {
                  if (stepIdx >= lastStepIdx && !playing) setStepIdx(0);
                  setPlaying((p) => !p);
                }}
                aria-label={playing ? "Pause trace animation" : "Play trace animation"}
                className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-line bg-white/[0.04] px-2.5 py-1 text-xs text-fg-1 hover:bg-white/[0.08]"
              >
                {playing ? (
                  <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {playing ? "Pause" : "Play"}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setPlaying(false);
                setStepIdx((i) => Math.max(0, i - 1));
              }}
              disabled={stepIdx === 0}
              aria-label="Previous iteration"
              className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-line bg-white/[0.04] px-2.5 py-1 text-xs text-fg-1 hover:bg-white/[0.08] disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Prev
            </button>
            <button
              type="button"
              onClick={() => {
                setPlaying(false);
                setStepIdx((i) => Math.min(lastStepIdx, i + 1));
              }}
              disabled={stepIdx === lastStepIdx}
              aria-label="Next iteration"
              className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-line bg-white/[0.04] px-2.5 py-1 text-xs text-fg-1 hover:bg-white/[0.08] disabled:opacity-40"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="overflow-x-auto pb-1">
          <div className="min-w-[420px] space-y-2">
            <ol className="grid grid-cols-9 gap-1.5">
              {PRACTICE_ARRAY.map((val, idx) => {
                const out = idx < currentStep.low || idx > currentStep.high;
                const isMid = idx === currentStep.mid;
                const tags = [
                  idx === currentStep.low && "low",
                  isMid && "mid",
                  idx === currentStep.high && "high",
                ].filter(Boolean) as string[];
                const mark =
                  tags.length > 1
                    ? tags.map((t) => t[0].toUpperCase()).join("·")
                    : tags[0];
                return (
                  <li
                    key={idx}
                    className={`flex flex-col items-center rounded-xl border px-1 py-2 transition-all duration-500 ${
                      out
                        ? "border-white/5 text-fg-3 opacity-35"
                        : isMid
                          ? "-translate-y-1 border-brand-400 bg-brand-500/25 text-white shadow-[0_0_28px_-6px_rgb(129_140_248/0.9)]"
                          : "border-line bg-white/[0.04] text-fg-1"
                    }`}
                  >
                    <span className="font-mono text-base font-semibold">
                      {val}
                    </span>
                    <span className="mt-1 min-h-[14px] font-mono text-xs uppercase text-brand-300">
                      {mark ?? `[${idx}]`}
                    </span>
                  </li>
                );
              })}
            </ol>

            {/* 9-segment active search range bar */}
            <div
              aria-hidden="true"
              className="grid grid-cols-9 gap-1.5"
            >
              {PRACTICE_ARRAY.map((_, idx) => {
                const inRange =
                  idx >= currentStep.low && idx <= currentStep.high;
                const isMid = idx === currentStep.mid;
                return (
                  <div
                    key={idx}
                    className={`h-1.5 rounded-full transition-colors duration-500 ${
                      isMid
                        ? "bg-cyan-glow"
                        : inRange
                          ? "bg-brand-400/70"
                          : "bg-white/10"
                    }`}
                  />
                );
              })}
            </div>
          </div>
        </div>

        <p className="text-xs text-fg-3">L = low · M = mid · H = high</p>
        <p aria-live="polite" className="text-xs text-fg-2">
          Iteration {currentStep.iteration}: low = {currentStep.low}, high ={" "}
          {currentStep.high}, mid = {currentStep.mid} (array[{currentStep.mid}]
          = {currentStep.midValue}) → {currentStep.decision}.
        </p>
      </div>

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
}
