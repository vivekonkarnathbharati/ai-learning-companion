"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, BookOpen } from "lucide-react";
import {
  ALGORITHM_STEPS,
  IMPORTANT_POINTS,
  LEARNING_OBJECTIVE,
  PRACTICE_ARRAY,
  PRACTICE_REQUIREMENTS,
  PRACTICE_TARGET,
} from "@/core/concept";

/**
 * Sticky practice problem banner with a collapsible Binary Search Concept Card.
 */
export function ConceptCardPanel() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <div
        aria-label="Sticky practice problem summary"
        className="sticky top-0 z-20 flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/95 px-3 py-2 text-xs text-slate-200 shadow backdrop-blur lg:hidden"
      >
        <span className="font-mono">
          Target <strong className="text-indigo-300">{PRACTICE_TARGET}</strong> ·
          [3, 8, 12, …, 56]
        </span>
      </div>

      <section
        aria-label="Practice problem and concept card"
        className="rounded-xl border border-slate-800 bg-slate-900/95 p-4 shadow-lg"
      >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wider text-indigo-400">
            Practice Problem — Binary Search
          </h2>
          <p className="mt-1 text-sm text-slate-200">
            Explain how Binary Search locates target{" "}
            <span className="rounded bg-indigo-500/20 px-1.5 py-0.5 font-mono font-bold text-indigo-300">
              {PRACTICE_TARGET}
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          aria-controls="concept-card-details"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
        >
          <BookOpen className="h-3.5 w-3.5 text-indigo-400" aria-hidden="true" />
          {open ? "Hide Concept Card" : "Show Concept Card"}
          {open ? (
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Always-visible sorted array with 0-based indices */}
      <div
        className="mt-3 grid grid-cols-5 gap-2 sm:grid-cols-9"
        role="group"
        aria-label="Sorted array elements with zero-based indices"
      >
        {PRACTICE_ARRAY.map((val, idx) => (
          <div
            key={idx}
            className="flex flex-col items-center rounded-lg border border-slate-700/80 bg-slate-950/90 px-2 py-2 shadow-inner"
          >
            <span className="font-mono text-base font-bold text-white">
              {val}
            </span>
            <span className="mt-0.5 font-mono text-[11px] text-slate-400">
              [{idx}]
            </span>
          </div>
        ))}
      </div>

      {open && (
        <div
          id="concept-card-details"
          className="mt-4 max-h-[40vh] space-y-3 overflow-y-auto border-t border-slate-800 pt-3 text-xs text-slate-300"
        >
          <div>
            <h3 className="font-semibold text-slate-100">Learning Objective</h3>
            <p className="mt-0.5">{LEARNING_OBJECTIVE}</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <h3 className="font-semibold text-slate-100">Algorithm Steps</h3>
              <ol className="mt-1 list-inside list-decimal space-y-0.5">
                {ALGORITHM_STEPS.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ol>
            </div>
            <div>
              <h3 className="font-semibold text-slate-100">
                Your Explanation Should Include
              </h3>
              <ol className="mt-1 list-inside list-decimal space-y-0.5">
                {PRACTICE_REQUIREMENTS.map((req, i) => (
                  <li key={i}>{req}</li>
                ))}
              </ol>
              <h3 className="mt-2 font-semibold text-slate-100">
                Important Points
              </h3>
              <ul className="mt-1 list-inside list-disc space-y-0.5">
                {IMPORTANT_POINTS.map((pt, i) => (
                  <li key={i}>{pt}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
      </section>
    </>
  );
}
