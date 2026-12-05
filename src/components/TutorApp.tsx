"use client";

import { useState, type FormEvent, type KeyboardEvent } from "react";
import { AlertTriangle, Eye, RotateCcw, Send, Sparkles } from "lucide-react";
import {
  createInitialState,
  MAX_HINTS,
  MAX_INPUT_LENGTH,
  MAX_TURNS,
} from "@/core/flow";
import type { TurnResponse, TutorAction, TutorState } from "@/core/types";
import { ConceptCardPanel } from "./ConceptCardPanel";
import { SummaryCard } from "./SummaryCard";

const ACTION_BADGE: Record<TutorAction, string> = {
  CLARIFY: "Clarifying Question",
  HINT_1: "Hint 1",
  HINT_2: "Hint 2",
  REDIRECT: "Redirect",
  SUMMARY: "Summary",
  REVEAL_AND_SUMMARY: "Worked Solution",
};

/**
 * Interactive Socratic tutoring interface enforcing turn, hint, and
 * clarification limits in application state.
 */
export function TutorApp() {
  const [state, setState] = useState<TutorState>(() => createInitialState());
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isCompleted = state.status === "completed";

  async function submitTurn(explicitShowSolution = false): Promise<void> {
    if (loading || isCompleted) {
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/turn", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          state,
          input,
          explicitShowSolution,
        }),
      });

      const data = (await res.json()) as TurnResponse & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || "Failed to process turn.");
      }

      setState(data.state);
      setInput("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong. Try again."
      );
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: FormEvent): void {
    e.preventDefault();
    void submitTurn(false);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>): void {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      void submitTurn(false);
    }
  }

  function handleReset(): void {
    setState(createInitialState());
    setInput("");
    setError(null);
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-4xl flex-col gap-5 px-4 py-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-indigo-400">
            Teach, Don&apos;t Tell
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            The AI Learning Companion
          </h1>
        </div>

        <div
          className="flex flex-wrap items-center gap-2 text-xs font-medium"
          aria-label="Run progress counters"
        >
          <span className="rounded-full border border-slate-700 bg-slate-900 px-3 py-1 text-slate-200">
            Turn {state.turnsUsed}/{MAX_TURNS}
          </span>
          <span className="rounded-full border border-slate-700 bg-slate-900 px-3 py-1 text-slate-200">
            Hint {state.hintsUsed}/{MAX_HINTS}
          </span>
          <span
            className={`rounded-full border px-3 py-1 ${
              state.clarificationUsed
                ? "border-amber-500/40 bg-amber-500/10 text-amber-300"
                : "border-slate-700 bg-slate-900 text-slate-400"
            }`}
          >
            Clarification: {state.clarificationUsed ? "Used" : "Available"}
          </span>
        </div>
      </header>

      <ConceptCardPanel />

      {state.fallbackUsed && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            AI provider unavailable — running in clearly labelled rule-based
            fallback mode.
          </span>
        </div>
      )}

      {/* Conversation thread */}
      <section
        aria-label="Tutoring conversation"
        aria-live="polite"
        className="flex flex-1 flex-col gap-3 rounded-xl border border-slate-800 bg-slate-900/60 p-4"
      >
        {state.messages.length === 0 ? (
          <div className="my-auto flex flex-col items-center justify-center gap-4 px-2 py-6 text-center">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-indigo-500/30 bg-indigo-500/15 text-indigo-300">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="max-w-lg space-y-1.5">
              <h2 className="text-base font-semibold text-white">
                Walk me through your Binary Search trace
              </h2>
              <p className="text-sm text-slate-300">
                Submit your step-by-step explanation below to begin Turn 1 of{" "}
                {MAX_TURNS}. If you get stuck, I&apos;ll guide you with targeted
                questions and progressive hints.
              </p>
            </div>
            <div
              className="flex flex-wrap justify-center gap-2 pt-1 text-xs text-slate-300"
              aria-label="Checklist of what to include"
            >
              {[
                "Initial low & high",
                "Each mid & array[mid]",
                "low / high updates",
                "Final index",
                "Elements inspected",
              ].map((item) => (
                <span
                  key={item}
                  className="rounded-full border border-slate-700/80 bg-slate-950/70 px-3 py-1"
                >
                  {item}
                </span>
              ))}
            </div>
          </div>
        ) : (
          state.messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col gap-1 rounded-lg p-3.5 text-sm ${
                msg.role === "learner"
                  ? "ml-auto max-w-[85%] border border-indigo-500/30 bg-indigo-600/20 text-slate-100"
                  : "mr-auto max-w-[90%] border border-slate-700 bg-slate-800/90 text-slate-100"
              }`}
            >
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <span>
                  {msg.role === "learner"
                    ? `You (Turn ${msg.turnNumber})`
                    : "AI Tutor"}
                </span>
                {msg.action && (
                  <span className="rounded bg-slate-700 px-1.5 py-0.5 text-[10px] text-indigo-300">
                    {ACTION_BADGE[msg.action]}
                  </span>
                )}
              </div>
              <p className="whitespace-pre-wrap leading-relaxed">
                {msg.content}
              </p>
            </div>
          ))
        )}
      </section>

      {error && (
        <p role="alert" className="text-sm text-rose-400">
          {error}
        </p>
      )}

      {state.summary ? (
        <SummaryCard summary={state.summary} onReset={handleReset} />
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label
              htmlFor="learner-input"
              className="block text-xs font-medium text-slate-300"
            >
              Your Binary Search Explanation (Turn{" "}
              {Math.min(state.turnsUsed + 1, MAX_TURNS)} of {MAX_TURNS})
            </label>
            <textarea
              id="learner-input"
              rows={4}
              maxLength={MAX_INPUT_LENGTH}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={loading || isCompleted}
              placeholder="Explain initial low and high, each mid index and array[mid] value, how low/high updates, final index, and total middle elements inspected..."
              className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-900 p-3 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 disabled:opacity-50"
            />
            <div className="mt-1 flex justify-between text-[11px] text-slate-400">
              <span>
                Every submission counts as 1 turn (Ctrl/⌘ + Enter to submit).
              </span>
              <span>
                {input.length}/{MAX_INPUT_LENGTH}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="submit"
                disabled={loading || isCompleted}
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 disabled:opacity-50"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                {loading ? "Evaluating..." : "Submit Attempt"}
              </button>

              <button
                type="button"
                onClick={() => void submitTurn(true)}
                disabled={loading || isCompleted}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 disabled:opacity-50"
              >
                <Eye className="h-4 w-4" aria-hidden="true" />
                Show Solution
              </button>
            </div>

            {state.turnsUsed > 0 && (
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-400 transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Start New Run
              </button>
            )}
          </div>
        </form>
      )}
    </div>
  );
}
