"use client";

import { memo, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Target,
  X,
} from "lucide-react";
import {
  ALGORITHM_STEPS,
  IMPORTANT_POINTS,
  LEARNING_OBJECTIVE,
  PRACTICE_ARRAY,
  PRACTICE_REQUIREMENTS,
  PRACTICE_TARGET,
} from "@/core/concept";

/**
 * Array visualizer strip highlighting only the Target tile (never mid/low/high mid-run).
 */
export function ArrayRuler({
  array,
  target,
}: {
  array: readonly number[];
  target: number;
}) {
  return (
    <div>
      <ol
        aria-label="Sorted array with zero-based indices"
        className="mt-3 grid grid-cols-5 gap-2 sm:grid-cols-9"
      >
        {array.map((v, i) => {
          const isTarget = v === target;
          return (
            <li
              key={i}
              className={`relative flex flex-col items-center rounded-xl border px-1 pb-1.5 pt-2.5 forced-colors:border-[CanvasText] ${
                isTarget
                  ? "border-cyan-glow/60 bg-cyan-glow/10 shadow-[0_0_24px_-4px_rgb(34_211_238/0.55)]"
                  : "border-line bg-white/[0.03]"
              }`}
            >
              {isTarget && (
                <span className="absolute -top-2.5 rounded-full bg-cyan-glow px-1.5 py-0.5 text-xs font-bold uppercase leading-none tracking-wider text-ink-950">
                  Target
                </span>
              )}
              <span className="font-mono text-base font-semibold text-fg-1">
                {v}
              </span>
              <span className="mt-0.5 font-mono text-xs text-fg-3">[{i}]</span>
            </li>
          );
        })}
      </ol>
      <div className="mt-2 flex items-center gap-2 text-xs text-fg-3">
        <span>sorted ascending</span>
        <span className="h-px flex-1 bg-linear-to-r from-white/10 to-brand-400/60" />
        <span aria-hidden="true">→</span>
      </div>
    </div>
  );
}

/**
 * Left-rail MissionCard displaying the practice problem, ArrayRuler,
 * static requirements checklist, and a portaled Concept Card modal dialog
 * (escaping backdrop-filter containment so it centers cleanly over the viewport).
 */
export const ConceptCardPanel = memo(function ConceptCardPanel() {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent): void {
      if (e.key === "Escape") {
        setOpen(false);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const modal = open ? (
    <div
      id="concept-card-details"
      role="dialog"
      aria-modal="true"
      aria-label="Binary Search Concept Card"
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/85 p-4 backdrop-blur-sm"
      onClick={() => setOpen(false)}
    >
      <div
        className="w-full max-w-3xl space-y-4 rounded-2xl border border-brand-400/30 bg-ink-900 p-6 shadow-2xl forced-colors:border-[CanvasText]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-line pb-3">
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-brand-300" aria-hidden="true" />
            <h3 className="font-display text-lg font-semibold text-fg-1">
              Concept Card — Binary Search
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close Concept Card"
            className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-xl border border-line bg-white/[0.05] text-fg-2 hover:bg-white/[0.1] hover:text-fg-1"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="rounded-xl border border-brand-400/25 bg-brand-500/10 p-3.5 text-xs">
          <h4 className="font-semibold uppercase tracking-wider text-brand-300">
            Learning Objective
          </h4>
          <p className="mt-1 text-sm leading-relaxed text-fg-1">
            {LEARNING_OBJECTIVE}
          </p>
        </div>

        <div className="grid max-h-[55vh] grid-cols-1 gap-5 overflow-y-auto md:grid-cols-2">
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-fg-1">
              Algorithm Steps
            </h4>
            <ol className="mt-2.5 space-y-2 text-xs text-fg-2">
              {ALGORITHM_STEPS.map((step, i) => (
                <li key={i} className="flex items-start gap-2.5">
                  <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border border-brand-400/40 bg-brand-500/15 font-mono text-xs text-brand-300">
                    {i + 1}
                  </span>
                  <span className="leading-relaxed">{step}</span>
                </li>
              ))}
            </ol>
          </div>

          <div className="rounded-xl border border-cyan-glow/25 bg-cyan-glow/[0.06] p-4">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-cyan-glow">
              Important Points
            </h4>
            <ul className="mt-2.5 space-y-2 text-xs text-fg-1">
              {IMPORTANT_POINTS.map((pt, i) => (
                <li key={i} className="flex items-start gap-2">
                  <Check
                    className="mt-0.5 h-4 w-4 shrink-0 text-cyan-glow"
                    aria-hidden="true"
                  />
                  <span className="leading-relaxed">{pt}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  ) : null;

  return (
    <>
      <section
        aria-label="Practice problem and concept card"
        className="glass rounded-2xl p-4 forced-colors:border-[CanvasText]"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-brand-300">
              PRACTICE PROBLEM — BINARY SEARCH
            </p>
            <h2 className="mt-1 font-display text-lg font-semibold text-fg-1">
              Find{" "}
              <span className="inline-flex items-center gap-1 rounded-lg border border-cyan-glow/40 bg-cyan-glow/15 px-2 py-0.5 font-mono text-base font-bold text-cyan-glow">
                <Target className="h-3.5 w-3.5" aria-hidden="true" />
                {PRACTICE_TARGET}
              </span>{" "}
              in the sorted array
            </h2>
          </div>

          <button
            type="button"
            onClick={() => setOpen((prev) => !prev)}
            aria-expanded={open}
            aria-controls="concept-card-details"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-line bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-fg-1 transition hover:bg-white/[0.08] forced-colors:border-[ButtonText]"
          >
            <BookOpen
              className="h-3.5 w-3.5 text-brand-300"
              aria-hidden="true"
            />
            {open ? "Hide Concept Card" : "Show Concept Card"}
            {open ? (
              <ChevronUp className="h-3.5 w-3.5 text-fg-3" aria-hidden="true" />
            ) : (
              <ChevronDown
                className="h-3.5 w-3.5 text-fg-3"
                aria-hidden="true"
              />
            )}
          </button>
        </div>

        <ArrayRuler array={PRACTICE_ARRAY} target={PRACTICE_TARGET} />

        <div className="mt-3 border-t border-line pt-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-fg-3">
            Your answer should include
          </p>
          <ol className="mt-1.5 space-y-1 text-xs text-fg-2">
            {PRACTICE_REQUIREMENTS.map((req, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full bg-white/[0.07] font-mono text-xs text-fg-2">
                  {idx + 1}
                </span>
                <span>{req}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {mounted && typeof document !== "undefined" && modal
        ? createPortal(modal, document.body)
        : modal}
    </>
  );
});
