"use client";

import { memo } from "react";

interface PracticeModeSwitchProps {
  isCustomMode: boolean;
  onSwitchMode: (custom: boolean) => void;
}

/**
 * Memoized two-option mode switcher allowing learners and evaluators to stay on
 * the default Binary Search showcase or switch to Ask Any Topic mode.
 */
export const PracticeModeSwitch = memo(function PracticeModeSwitch({
  isCustomMode,
  onSwitchMode,
}: PracticeModeSwitchProps) {
  return (
    <div className="glass rounded-2xl p-2.5 forced-colors:border-[CanvasText]">
      <div className="mb-1.5 flex items-center justify-between px-1">
        <span className="text-xs font-semibold uppercase tracking-[0.12em] text-fg-2">
          Practice Mode
        </span>
        <span className="text-xs text-fg-3">Want to ask something else?</span>
      </div>
      <div
        role="group"
        aria-label="Practice mode"
        className="grid grid-cols-2 gap-1.5 rounded-xl bg-ink-950/60 p-1"
      >
        <button
          type="button"
          aria-pressed={!isCustomMode}
          onClick={() => onSwitchMode(false)}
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
          onClick={() => onSwitchMode(true)}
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
  );
});
