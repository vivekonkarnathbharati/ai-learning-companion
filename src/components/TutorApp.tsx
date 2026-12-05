"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { AlertTriangle } from "lucide-react";
import { PRACTICE_ARRAY, PRACTICE_TARGET } from "@/core/concept";
import { createInitialState, MAX_TURNS } from "@/core/flow";
import type { TurnResponse, TurnTrace, TutorState } from "@/core/types";
import { AuroraBackground } from "./AuroraBackground";
import { ChatThread } from "./ChatThread";
import { ComposerForm } from "./ComposerForm";
import { ConceptCardPanel } from "./ConceptCardPanel";
import { CustomTopicPanel } from "./CustomTopicPanel";
import { RunPath } from "./RunPath";
import { SocraticGuideVisual } from "./SocraticGuideVisual";
import { SummaryCard } from "./SummaryCard";
import { TopBar } from "./TopBar";

/**
 * Socratic Lab interactive tutoring shell orchestrating state, API turns,
 * keyboard shortcuts, and memoized child panes.
 */
export function TutorApp() {
  const [state, setState] = useState<TutorState>(() => createInitialState());
  const [traces, setTraces] = useState<TurnTrace[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPresets, setShowPresets] = useState(false);

  const runId = useRef(0);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const presetTriggerRef = useRef<HTMLButtonElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const isCompleted = state.status === "completed";
  const isCustomMode = Boolean(state.isCustomTopic);
  const composerInLeftRail = state.turnsUsed > 0 || loading;
  const tutorMessages = useMemo(
    () => state.messages.filter((m) => m.role === "tutor"),
    [state.messages]
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    const reduced = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    endRef.current?.scrollIntoView?.({
      behavior: reduced ? "auto" : "smooth",
      block: "end",
    });
  }, [state.messages.length, loading]);

  useEffect(() => {
    if (!showPresets) return;
    function onDocKey(e: globalThis.KeyboardEvent): void {
      if (e.key === "Escape") {
        setShowPresets(false);
        presetTriggerRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onDocKey);
    return () => window.removeEventListener("keydown", onDocKey);
  }, [showPresets]);

  const submitTurn = useCallback(
    async (explicitShowSolution = false): Promise<void> => {
      if (loading || isCompleted) return;

      const currentRun = runId.current;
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

        const rawText = await res.text();
        let data: (TurnResponse & { error?: string }) | null = null;
        try {
          data = JSON.parse(rawText) as TurnResponse & { error?: string };
        } catch {
          throw new Error(
            "Server returned an unexpected response. Please try again."
          );
        }
        if (!res.ok || !data) {
          throw new Error(data?.error || "Failed to process turn.");
        }

        if (currentRun !== runId.current) return;

        setState(data.state);
        if (data.trace) {
          setTraces((prev) => [...prev, data.trace]);
        }
        setInput("");

        if (data.state.status === "active") {
          setTimeout(() => textareaRef.current?.focus(), 0);
        }
      } catch (err) {
        if (currentRun !== runId.current) return;
        setError(
          err instanceof Error
            ? err.message
            : "Something went wrong. Try again."
        );
      } finally {
        if (currentRun === runId.current) {
          setLoading(false);
        }
      }
    },
    [loading, isCompleted, state, input]
  );

  const handleSubmit = useCallback(
    (e: FormEvent): void => {
      e.preventDefault();
      void submitTurn(false);
    },
    [submitTurn]
  );

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLTextAreaElement>): void => {
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        e.preventDefault();
        void submitTurn(false);
      }
    },
    [submitTurn]
  );

  const handleShowSolution = useCallback((): void => {
    void submitTurn(true);
  }, [submitTurn]);

  const handleReset = useCallback((): void => {
    runId.current += 1;
    setLoading(false);
    setState(createInitialState(isCustomMode));
    setTraces([]);
    setInput("");
    setError(null);
    setShowPresets(false);
  }, [isCustomMode]);

  const handleSwitchMode = useCallback(
    (custom: boolean): void => {
      if (custom === isCustomMode && state.turnsUsed === 0) return;
      runId.current += 1;
      setLoading(false);
      setState(createInitialState(custom));
      setTraces([]);
      setInput("");
      setError(null);
      setShowPresets(false);
    },
    [isCustomMode, state.turnsUsed]
  );

  const handleTogglePresets = useCallback((): void => {
    setShowPresets((p) => !p);
  }, []);

  const handleSelectPreset = useCallback((text: string): void => {
    setInput(text);
    setShowPresets(false);
    textareaRef.current?.focus();
  }, []);

  const composerNode = !state.summary ? (
    <div className="motion-safe:animate-rise transition-all duration-300">
      <ComposerForm
        input={input}
        loading={loading}
        isCompleted={isCompleted}
        isCustomTopic={isCustomMode}
        compact={composerInLeftRail}
        turnsUsed={state.turnsUsed}
        error={error}
        showPresets={showPresets}
        textareaRef={textareaRef}
        presetTriggerRef={presetTriggerRef}
        onInputChange={setInput}
        onTogglePresets={handleTogglePresets}
        onSelectPreset={handleSelectPreset}
        onSubmit={handleSubmit}
        onKeyDown={handleKeyDown}
        onShowSolution={handleShowSolution}
        onReset={handleReset}
      />
    </div>
  ) : null;

  return (
    <div className="relative flex min-h-dvh flex-col">
      <AuroraBackground />

      <a
        href="#learner-input"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-brand-500 focus:px-3 focus:py-2 focus:text-xs focus:font-semibold focus:text-white"
      >
        Skip to explanation input
      </a>

      <div
        role="note"
        aria-label="Practice problem reminder"
        className="sticky top-0 z-20 border-b border-line bg-ink-950/95 px-4 py-2 font-mono text-xs text-fg-1 backdrop-blur lg:hidden"
      >
        {isCustomMode ? (
          <span>Ask Any Topic · Socratic hints without code leaks</span>
        ) : (
          <>
            Target <strong className="text-cyan-glow">{PRACTICE_TARGET}</strong>{" "}
            · [{PRACTICE_ARRAY.join(", ")}]
          </>
        )}
      </div>

      <TopBar
        turnsUsed={state.turnsUsed}
        hintsUsed={state.hintsUsed}
        clarificationUsed={state.clarificationUsed}
        fallbackUsed={state.fallbackUsed}
      />

      <main className="mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 items-start gap-5 px-4 pb-6 sm:px-6 lg:grid-cols-[minmax(340px,430px)_1fr]">
        <div className="space-y-3 lg:sticky lg:top-4">
          <div className="glass rounded-2xl p-2.5 forced-colors:border-[CanvasText]">
            <div className="mb-1.5 flex items-center justify-between px-1">
              <span className="text-xs font-semibold uppercase tracking-[0.12em] text-fg-2">
                Practice Mode
              </span>
              <span className="text-xs text-fg-3">
                Want to ask something else?
              </span>
            </div>
            <div
              role="group"
              aria-label="Practice mode"
              className="grid grid-cols-2 gap-1.5 rounded-xl bg-ink-950/60 p-1"
            >
              <button
                type="button"
                aria-pressed={!isCustomMode}
                onClick={() => handleSwitchMode(false)}
                className={`min-h-9 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                  !isCustomMode
                    ? "bg-brand-500 text-white shadow-sm"
                    : "text-fg-2 hover:bg-white/[0.05] hover:text-fg-1"
                }`}
              >
                Binary Search
              </button>
              <button
                type="button"
                aria-pressed={isCustomMode}
                onClick={() => handleSwitchMode(true)}
                className={`min-h-9 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                  isCustomMode
                    ? "bg-linear-to-r from-brand-500 to-cyan-glow/80 text-white shadow-sm"
                    : "text-fg-2 hover:bg-white/[0.05] hover:text-fg-1"
                }`}
              >
                Ask Any Topic
              </button>
            </div>
          </div>

          {isCustomMode ? (
            <CustomTopicPanel onSelectPrompt={handleSelectPreset} />
          ) : (
            <ConceptCardPanel />
          )}
          <RunPath
            turnsUsed={state.turnsUsed}
            status={state.status}
            tutorMessages={tutorMessages}
            traces={traces}
          />
          {composerInLeftRail && composerNode}
        </div>

        <div className="flex flex-col gap-3">
          {state.fallbackUsed && (
            <div
              role="status"
              className="flex shrink-0 items-center gap-2 rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-2.5 text-xs text-amber-200"
            >
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                Rule-based fallback was used on one or more turns (see message
                badges for details).
              </span>
            </div>
          )}

          <div className="glass flex flex-1 flex-col rounded-2xl p-4 transition-all duration-300 forced-colors:border-[CanvasText]">
            <div className="mb-3 flex shrink-0 items-center justify-between border-b border-line pb-3">
              <h2 className="font-display text-sm font-semibold text-fg-1">
                Conversation
              </h2>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white/[0.04] px-2.5 py-1 text-xs text-fg-2">
                {isCompleted
                  ? "Run complete"
                  : loading
                    ? "Evaluating turn…"
                    : `Turn ${Math.min(state.turnsUsed + 1, MAX_TURNS)} of ${MAX_TURNS}`}
              </span>
            </div>

            <div className="flex flex-1 flex-col gap-3">
              <SocraticGuideVisual
                turnsUsed={state.turnsUsed}
                clarificationUsed={state.clarificationUsed}
                status={state.status}
                messages={state.messages}
                loading={loading}
                isCustomTopic={isCustomMode}
              />

              <ChatThread
                messages={state.messages}
                loading={loading}
                isCustomTopic={isCustomMode}
                endRef={endRef}
              />

              {state.summary && (
                <div className="pt-2">
                  <SummaryCard summary={state.summary} onReset={handleReset} />
                </div>
              )}
            </div>
          </div>

          {!composerInLeftRail && composerNode}
        </div>
      </main>
    </div>
  );
}
