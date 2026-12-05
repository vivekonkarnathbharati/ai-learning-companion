"use client";

import { memo, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { PRACTICE_TRACE } from "@/core/binarySearch";
import { PRACTICE_ARRAY } from "@/core/concept";

function getPointerTag(
  idx: number,
  low: number,
  mid: number,
  high: number
): string {
  const tags: string[] = [];
  if (idx === low) tags.push("low");
  if (idx === mid) tags.push("mid");
  if (idx === high) tags.push("high");
  if (tags.length === 0) return `[${idx}]`;
  return tags.length > 1 ? tags.map((t) => t[0].toUpperCase()).join("·") : tags[0];
}

/**
 * Memoized post-run Binary Search trace stepper with 9-segment range bar
 * and optional autoplay (hidden when prefers-reduced-motion is enabled).
 */
export const TraceStepper = memo(function TraceStepper() {
  const steps = PRACTICE_TRACE.steps;
  const lastStepIdx = steps.length - 1;

  const [stepIdx, setStepIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const currentStep = steps[stepIdx];

  useEffect(() => {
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
    <div className="space-y-3 rounded-xl border border-line bg-ink-900/60 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-fg-3">
          Post-Run Trace Stepper (Iteration {currentStep.iteration} of{" "}
          {steps.length})
        </h3>
        <div className="flex items-center gap-1.5">
          {!reducedMotion && (
            <button
              type="button"
              onClick={() => {
                if (stepIdx >= lastStepIdx && !playing) setStepIdx(0);
                setPlaying((p) => !p);
              }}
              aria-label={
                playing ? "Pause trace animation" : "Play trace animation"
              }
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
              const label = getPointerTag(
                idx,
                currentStep.low,
                currentStep.mid,
                currentStep.high
              );
              const tileTone = out
                ? "border-white/5 text-fg-3 opacity-35"
                : isMid
                  ? "-translate-y-1 border-brand-400 bg-brand-500/25 text-white shadow-[0_0_28px_-6px_rgb(129_140_248/0.9)]"
                  : "border-line bg-white/[0.04] text-fg-1";

              return (
                <li
                  key={idx}
                  className={`flex flex-col items-center rounded-xl border px-1 py-2 transition-all duration-500 ${tileTone}`}
                >
                  <span className="font-mono text-base font-semibold">
                    {val}
                  </span>
                  <span className="mt-1 min-h-[14px] font-mono text-xs uppercase text-brand-300">
                    {label}
                  </span>
                </li>
              );
            })}
          </ol>

          <div aria-hidden="true" className="grid grid-cols-9 gap-1.5">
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
        {currentStep.high}, mid = {currentStep.mid} (array[{currentStep.mid}] ={" "}
        {currentStep.midValue}) → {currentStep.decision}.
      </p>
    </div>
  );
});
