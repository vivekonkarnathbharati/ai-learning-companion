"use client";

import { memo, type RefObject } from "react";
import { Sparkles, User } from "lucide-react";
import { PRACTICE_TARGET } from "@/core/concept";
import type { ChatMessage, FallbackReason } from "@/core/types";
import { ACTION_UI } from "./actionUi";

const FALLBACK_LABELS: Record<Exclude<FallbackReason, null>, string> = {
  provider: "Fallback (AI provider unavailable)",
  guardrail: "Fallback (guardrail retry limit)",
  invalid_output: "Fallback (invalid AI response)",
};

interface ChatThreadProps {
  messages: readonly ChatMessage[];
  loading: boolean;
  isCustomTopic?: boolean;
  endRef: RefObject<HTMLDivElement | null>;
}

/**
 * Memoized Socratic conversation message log with Welcome bubble, learner/tutor
 * bubbles, action chips, and typing indicator.
 */
export const ChatThread = memo(function ChatThread({
  messages,
  loading,
  isCustomTopic = false,
  endRef,
}: ChatThreadProps) {
  return (
    <div
      role="log"
      aria-label="Tutoring conversation"
      aria-live="polite"
      aria-relevant="additions"
      className="space-y-3"
    >
      {/* Static Welcome Bubble (kept out of state.messages) */}
      <article className="flex gap-3">
        <div className="mt-1 grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-linear-to-br from-brand-500 to-violet-glow shadow-[0_0_24px_-4px_rgb(139_92_246/0.7)]">
          <Sparkles className="h-4 w-4 text-white" aria-hidden="true" />
        </div>
        <div className="relative max-w-[92%] rounded-2xl rounded-tl-md border border-line bg-ink-900/60 p-4 pl-5 before:absolute before:inset-y-3 before:left-0 before:w-[3px] before:rounded-full before:bg-brand-400 forced-colors:border-[CanvasText]">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-400/30 bg-brand-400/10 px-2.5 py-1 text-xs font-medium text-brand-300">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Welcome
          </span>
          <p className="mt-2 text-[15px] leading-relaxed text-fg-1">
            {isCustomTopic
              ? "I won't hand you the answer. I'll help you find it. Ask any coding or CS question—or share your approach—and we'll work through it step by step."
              : `I won't hand you the answer. I'll help you find it. Walk me through how Binary Search locates ${PRACTICE_TARGET}.`}
          </p>
        </div>
      </article>

      {messages.map((msg) => {
        if (msg.role === "learner") {
          return (
            <article
              key={msg.id}
              className="flex justify-end gap-3 motion-safe:animate-rise"
            >
              <div className="max-w-[85%] rounded-2xl rounded-tr-md border border-brand-400/30 bg-linear-to-br from-brand-500/30 to-violet-glow/20 p-4 text-fg-1 forced-colors:border-[CanvasText]">
                <p className="text-xs font-semibold uppercase tracking-wider text-brand-300">
                  You · Turn {msg.turnNumber}
                </p>
                <p className="mt-1.5 whitespace-pre-wrap text-[15px] leading-relaxed">
                  {msg.content}
                </p>
              </div>
              <div
                aria-hidden="true"
                className="mt-1 grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-brand-400/30 bg-ink-800 text-brand-300"
              >
                <User className="h-4 w-4" />
              </div>
            </article>
          );
        }

        const ui = msg.action ? ACTION_UI[msg.action] : ACTION_UI.HINT_1;
        return (
          <article
            key={msg.id}
            className="flex gap-3 motion-safe:animate-rise"
          >
            <div className="mt-1 grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-linear-to-br from-brand-500 to-violet-glow shadow-[0_0_24px_-4px_rgb(139_92_246/0.7)]">
              <Sparkles className="h-4 w-4 text-white" aria-hidden="true" />
            </div>
            <div
              className={`relative max-w-[92%] rounded-2xl rounded-tl-md border border-line bg-ink-900/60 p-4 pl-5 before:absolute before:inset-y-3 before:left-0 before:w-[3px] before:rounded-full forced-colors:border-[CanvasText] ${ui.bar}`}
            >
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${ui.chip}`}
                >
                  <ui.Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  {ui.label}
                </span>
                {msg.isFallback && (
                  <span className="rounded-full bg-amber-400/15 px-2 py-0.5 text-xs text-amber-200">
                    {msg.fallbackReason
                      ? FALLBACK_LABELS[msg.fallbackReason]
                      : "Fallback"}
                  </span>
                )}
              </div>
              <p className="mt-2.5 whitespace-pre-wrap text-[15px] leading-relaxed text-fg-1">
                {msg.content}
              </p>
            </div>
          </article>
        );
      })}

      {loading && (
        <div
          role="status"
          className="flex items-center gap-3 motion-safe:animate-rise"
        >
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-linear-to-br from-brand-500 to-violet-glow">
            <Sparkles className="h-4 w-4 text-white" aria-hidden="true" />
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-2xl border border-line bg-ink-900/60 px-4 py-3">
            <span className="h-2 w-2 rounded-full bg-brand-300 motion-safe:animate-bounce" />
            <span className="h-2 w-2 rounded-full bg-brand-300 motion-safe:animate-bounce [animation-delay:150ms]" />
            <span className="h-2 w-2 rounded-full bg-brand-300 motion-safe:animate-bounce [animation-delay:300ms]" />
            <span className="sr-only">Tutor is evaluating your answer</span>
          </div>
        </div>
      )}
      <div ref={endRef} />
    </div>
  );
});
