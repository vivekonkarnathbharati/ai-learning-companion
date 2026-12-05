"use client";

import { AlertTriangle } from "lucide-react";
import { PRACTICE_ARRAY, PRACTICE_TARGET } from "@/core/concept";
import { MAX_TURNS } from "@/core/flow";
import { AuroraBackground } from "./AuroraBackground";
import { ChatThread } from "./ChatThread";
import { ComposerForm } from "./ComposerForm";
import { ConceptCardPanel } from "./ConceptCardPanel";
import { CustomTopicPanel } from "./CustomTopicPanel";
import { PracticeModeSwitch } from "./PracticeModeSwitch";
import { RunPath } from "./RunPath";
import { SocraticGuideVisual } from "./SocraticGuideVisual";
import { SummaryCard } from "./SummaryCard";
import { TopBar } from "./TopBar";
import { useTutorSession } from "./useTutorSession";

/**
 * Socratic Lab interactive tutoring shell orchestrating responsive layout
 * and memoized child panes.
 */
export function TutorApp() {
  const {
    state,
    traces,
    input,
    setInput,
    loading,
    error,
    showPresets,
    isCompleted,
    isCustomMode,
    composerInLeftRail,
    tutorMessages,
    textareaRef,
    presetTriggerRef,
    endRef,
    handleSubmit,
    handleKeyDown,
    handleShowSolution,
    handleReset,
    handleSwitchMode,
    handleTogglePresets,
    handleSelectPreset,
  } = useTutorSession();

  const statusPill = isCompleted
    ? "Run complete"
    : loading
      ? "Evaluating turn…"
      : `Turn ${Math.min(state.turnsUsed + 1, MAX_TURNS)} of ${MAX_TURNS}`;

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
        <div className="space-y-3 lg:sticky lg:top-4 lg:max-h-[calc(100dvh-2rem)] lg:overflow-y-auto lg:pr-1">
          <PracticeModeSwitch
            isCustomMode={isCustomMode}
            onSwitchMode={handleSwitchMode}
          />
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
                {statusPill}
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
