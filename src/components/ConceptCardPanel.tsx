"use client";

import { useState } from "react";
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Target,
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
        className="mt-4 grid grid-cols-5 gap-2 sm:grid-cols-9"
      >
        {array.map((v, i) => {
          const isTarget = v === target;
          return (
            <li
              key={i}
              className={`relative flex flex-col items-center rounded-xl border px-1 pb-1.5 pt-3 forced-colors:border-[CanvasText] ${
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
              <span className="font-mono text-lg font-semibold text-fg-1">
                {v}
              </span>
              <span className="mt-1 font-mono text-xs text-fg-3">[{i}]</span>
            </li>
          );
        })}
      </ol>
      <div className="mt-2.5 flex items-center gap-2 text-xs text-fg-3">
        <span>sorted ascending</span>
        <span className="h-px flex-1 bg-linear-to-r from-white/10 to-brand-400/60" />
        <span aria-hidden="true">→</span>
      </div>
    </div>
  );
}

/**
 * Left-rail MissionCard displaying the practice problem, ArrayRuler,
 * static requirements checklist, and collapsible ConceptDrawer.
 */
export function ConceptCardPanel() {
  const [open, setOpen] = useState(false);

  return (
    <section
      aria-label="Practice problem and concept card"
      className="glass rounded-2xl p-5 forced-colors:border-[CanvasText]"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-brand-300">
            PRACTICE PROBLEM — BINARY SEARCH
          </p>
          <h2 className="mt-1.5 font-display text-lg font-semibold text-fg-1">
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
          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-line bg-white/[0.04] px-3 py-2 text-xs font-medium text-fg-1 transition hover:bg-white/[0.08] forced-colors:border-[ButtonText]"
        >
          <BookOpen className="h-3.5 w-3.5 text-brand-300" aria-hidden="true" />
          {open ? "Hide Concept Card" : "Show Concept Card"}
          {open ? (
            <ChevronUp className="h-3.5 w-3.5 text-fg-3" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5 text-fg-3" aria-hidden="true" />
          )}
        </button>
      </div>

      <ArrayRuler array={PRACTICE_ARRAY} target={PRACTICE_TARGET} />

      <div className="mt-4 border-t border-line pt-3.5">
        <p className="text-xs font-semibold uppercase tracking-wider text-fg-3">
          Your answer should include
        </p>
        <ol className="mt-2 space-y-1.5 text-xs text-fg-2">
          {PRACTICE_REQUIREMENTS.map((req, idx) => (
            <li key={idx} className="flex items-start gap-2.5">
              <span className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full bg-white/[0.07] font-mono text-xs text-fg-2">
                {idx + 1}
              </span>
              <span>{req}</span>
            </li>
          ))}
        </ol>
      </div>

      {open && (
        <div
          id="concept-card-details"
          className="mt-4 max-h-[50vh] space-y-4 overflow-y-auto border-t border-line pt-4 text-xs text-fg-2"
        >
          <div className="rounded-xl border border-brand-400/25 bg-brand-500/10 p-3">
            <h3 className="font-semibold text-brand-300">Learning Objective</h3>
            <p className="mt-1 leading-relaxed text-fg-1">
              {LEARNING_OBJECTIVE}
            </p>
          </div>

          <div>
            <h3 className="font-semibold text-fg-1">Algorithm Steps</h3>
            <ol className="mt-2 space-y-2">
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

          <div>
            <h3 className="font-semibold text-fg-1">Important Points</h3>
            <ul className="mt-2 space-y-1.5">
              {IMPORTANT_POINTS.map((pt, i) => (
                <li key={i} className="flex items-start gap-2">
                  <Check
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan-glow"
                    aria-hidden="true"
                  />
                  <span>{pt}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </section>
  );
}
