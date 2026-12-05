"use client";

import { memo } from "react";
import type { ChatMessage, RunStatus, TutorAction } from "@/core/types";

interface SocraticGuideVisualProps {
  turnsUsed: number;
  clarificationUsed: boolean;
  status: RunStatus;
  messages: readonly ChatMessage[];
  loading: boolean;
  isCustomTopic?: boolean;
}

function findLastTutorAction(
  messages: readonly ChatMessage[]
): TutorAction | undefined {
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i].role === "tutor") {
      return messages[i].action;
    }
  }
  return undefined;
}

function getHint1Dialogue(
  turnsUsed: number,
  clarificationUsed: boolean,
  isCustomTopic: boolean
): { tag: string; message: string } {
  const isFinalNext = turnsUsed === 2 || clarificationUsed;
  const targetNoun = isCustomTopic ? "approach" : "trace";
  return {
    tag: isFinalNext ? "Final Turn · Use Hint 1" : "Next Step · Use Hint 1",
    message: isFinalNext
      ? `Use Hint 1 above to complete your ${targetNoun} on your final turn below.`
      : `Use Hint 1 above to update your ${targetNoun} and try again below—you still have 1 hint left if needed.`,
  };
}

function getRobotDialogue(
  turnsUsed: number,
  clarificationUsed: boolean,
  status: RunStatus,
  messages: readonly ChatMessage[],
  loading: boolean,
  isCustomTopic: boolean
): { tag: string; message: string } {
  if (loading) {
    return {
      tag: "Thinking",
      message: isCustomTopic
        ? "Reading your question and reasoning step by step—checking what to guide you on next..."
        : "Reading your explanation step by step—checking how you approached the search...",
    };
  }

  if (status === "completed") {
    return {
      tag: "Run Complete",
      message: isCustomTopic
        ? "Great effort! Explore your Understanding Summary and worked solution below, or hit Start New Run anytime."
        : "Great effort! Explore your Understanding Summary and the interactive trace stepper below, or hit Start New Run anytime.",
    };
  }

  if (turnsUsed === 0) {
    return {
      tag: "Ready to Coach",
      message: isCustomTopic
        ? "Hi! I'm your Socratic Bot. Ask any coding or CS question below—I'll guide your thinking step by step without giving away the code!"
        : "Hi! I'm your Socratic Bot. Type how Binary Search locates 31 below—don't worry if you're unsure, I'll guide you step by step!",
    };
  }

  const lastAction = findLastTutorAction(messages);

  switch (lastAction) {
    case "CLARIFY":
      return {
        tag: "Next Step · Clarify",
        message:
          "Reply to my quick question above so I know what you're thinking—a neutral clarification won't hurt your score!",
      };
    case "HINT_1":
      return getHint1Dialogue(turnsUsed, clarificationUsed, isCustomTopic);
    case "HINT_2":
      return {
        tag: "Final Turn · Use Hint 2",
        message: isCustomTopic
          ? "This is your final turn! Put Hint 1 and Hint 2 together and share your complete approach below."
          : "This is your final turn! Put Hint 1 and Hint 2 together and walk through your complete steps below.",
      };
    case "REDIRECT":
      return {
        tag: "Stay On Track",
        message: isCustomTopic
          ? turnsUsed === 2
            ? "Final turn ahead—share your coding or CS question or reasoning below."
            : "That message wasn't a coding or CS question. Share your topic or reasoning below to continue!"
          : turnsUsed === 2
            ? "Final turn ahead—share your Binary Search steps for locating 31 below."
            : "That message didn't cover the problem. Share your Binary Search steps below to move forward!",
      };
    default:
      return {
        tag: "Next Step",
        message: isCustomTopic
          ? "Refine your explanation below and submit!"
          : "Refine your Binary Search explanation below and submit!",
      };
  }
}

/**
 * Memoized animated SVG AI Robot companion with live step-by-step guidance.
 */
export const SocraticGuideVisual = memo(function SocraticGuideVisual({
  turnsUsed,
  clarificationUsed,
  status,
  messages,
  loading,
  isCustomTopic = false,
}: SocraticGuideVisualProps) {
  const { tag, message } = getRobotDialogue(
    turnsUsed,
    clarificationUsed,
    status,
    messages,
    loading,
    isCustomTopic
  );
  const isHappy = status === "completed";

  return (
    <aside
      aria-label="AI Robot guide"
      className="flex shrink-0 items-center gap-3.5 rounded-xl border border-line bg-ink-900/50 p-3 forced-colors:border-[CanvasText]"
    >
      {/* Lightweight inline SVG Robot (~2 KB) */}
      <div className="relative shrink-0 motion-safe:animate-[drift_5s_ease-in-out_infinite_alternate]">
        <svg
          width="68"
          height="68"
          viewBox="0 0 68 68"
          fill="none"
          aria-hidden="true"
          className="drop-shadow-[0_0_18px_rgba(34,211,238,0.45)]"
        >
          <defs>
            <linearGradient id="botBody" x1="10" y1="14" x2="58" y2="62" gradientUnits="userSpaceOnUse">
              <stop stopColor="#6366f1" />
              <stop offset="1" stopColor="#22d3ee" />
            </linearGradient>
          </defs>
          {/* Antenna */}
          <line x1="34" y1="14" x2="34" y2="6" stroke="#a5b4fc" strokeWidth="2.5" strokeLinecap="round" />
          <circle
            cx="34"
            cy="5"
            r="3.5"
            fill={loading ? "#fbbf24" : "#22d3ee"}
            className={loading ? "motion-safe:animate-ping" : ""}
          />
          <circle cx="34" cy="5" r="3" fill={loading ? "#fbbf24" : "#22d3ee"} />
          {/* Side ears */}
          <rect x="6" y="29" width="5" height="14" rx="2.5" fill="#818cf8" />
          <rect x="57" y="29" width="5" height="14" rx="2.5" fill="#818cf8" />
          {/* Head */}
          <rect x="11" y="14" width="46" height="40" rx="14" fill="url(#botBody)" />
          {/* Visor screen */}
          <rect x="16" y="21" width="36" height="22" rx="8" fill="#070a12" />
          {/* Eyes */}
          {isHappy ? (
            <>
              <path d="M22 32 Q25.5 27 29 32" stroke="#34d399" strokeWidth="2.8" strokeLinecap="round" fill="none" />
              <path d="M39 32 Q42.5 27 46 32" stroke="#34d399" strokeWidth="2.8" strokeLinecap="round" fill="none" />
            </>
          ) : (
            <>
              <circle
                cx="25.5"
                cy="31"
                r={loading ? "3" : "3.5"}
                fill={loading ? "#fbbf24" : "#22d3ee"}
                className={loading ? "motion-safe:animate-pulse" : ""}
              />
              <circle
                cx="42.5"
                cy="31"
                r={loading ? "3" : "3.5"}
                fill={loading ? "#fbbf24" : "#22d3ee"}
                className={loading ? "motion-safe:animate-pulse" : ""}
              />
            </>
          )}
          {/* Smile / speaking bar */}
          <path
            d={loading ? "M28 38 H40" : "M27 37 Q34 41 41 37"}
            stroke="#a5b4fc"
            strokeWidth="2.2"
            strokeLinecap="round"
            fill="none"
          />
          {/* Neck & shoulders */}
          <rect x="26" y="54" width="16" height="4" rx="2" fill="#818cf8" opacity="0.8" />
          <path d="M18 64 C18 59 50 59 50 64" stroke="url(#botBody)" strokeWidth="4" strokeLinecap="round" fill="none" />
        </svg>
      </div>

      {/* Speech Bubble pointing to Robot */}
      <div className="relative flex-1 rounded-2xl rounded-tl-sm border border-cyan-glow/30 bg-ink-900/80 px-4 py-3">
        <span className="inline-block rounded-full border border-cyan-glow/30 bg-cyan-glow/10 px-2.5 py-0.5 text-xs font-semibold text-cyan-glow">
          {tag}
        </span>
        <p className="mt-1.5 text-sm leading-relaxed text-fg-1">{message}</p>
      </div>
    </aside>
  );
});
