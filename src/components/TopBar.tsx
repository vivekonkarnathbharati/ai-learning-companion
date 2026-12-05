"use client";

import { memo } from "react";
import {
  CircleHelp,
  Lightbulb,
  MessageSquare,
  type LucideIcon,
} from "lucide-react";
import { MAX_HINTS, MAX_TURNS } from "@/core/flow";

interface TopBarProps {
  turnsUsed: number;
  hintsUsed: number;
  clarificationUsed: boolean;
  fallbackUsed: boolean;
}

function Pips({ used, max, tone }: { used: number; max: number; tone: string }) {
  return (
    <span aria-hidden="true" className="flex gap-1">
      {Array.from({ length: max }, (_, i) => (
        <span
          key={i}
          className={`h-2 w-2 rounded-full transition-colors duration-300 ${
            i < used ? tone : "bg-white/15"
          }`}
        />
      ))}
    </span>
  );
}

function Meter({
  Icon,
  label,
  used,
  max,
  tone,
  display,
  srText,
}: {
  Icon: LucideIcon;
  label: string;
  used: number;
  max: number;
  tone: string;
  display?: string;
  srText: string;
}) {
  return (
    <div className="glass inline-flex items-center gap-2.5 rounded-full px-3.5 py-2 text-xs forced-colors:border-[CanvasText]">
      <Icon className="h-3.5 w-3.5 text-fg-3" aria-hidden="true" />
      <span className="hidden text-fg-2 sm:inline" aria-hidden="true">
        {label}
      </span>
      <Pips used={used} max={max} tone={tone} />
      <span aria-hidden="true" className="font-mono text-fg-1">
        {display ?? `${used}/${max}`}
      </span>
      <span className="sr-only">{srText}</span>
    </div>
  );
}

/**
 * Memoized application top bar displaying brand mark and deterministic run meters.
 */
export const TopBar = memo(function TopBar({
  turnsUsed,
  hintsUsed,
  clarificationUsed,
  fallbackUsed,
}: TopBarProps) {
  return (
    <header className="mx-auto flex w-full max-w-7xl shrink-0 flex-wrap items-center justify-between gap-3 px-4 pb-3 pt-4 sm:px-6">
      <div className="flex items-center gap-3">
        <div
          aria-hidden="true"
          className="flex h-9 w-9 shrink-0 items-end justify-center gap-0.5 rounded-[10px] bg-linear-to-br from-brand-500 to-cyan-glow p-2 shadow-[0_0_24px_-4px_rgb(99_102_241/0.8)]"
        >
          <span className="h-2 w-1 rounded-full bg-white" />
          <span className="h-3 w-1 rounded-full bg-white" />
          <span className="h-4 w-1 rounded-full bg-white" />
          <span className="h-5 w-1 rounded-full bg-white" />
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-brand-300">
            TEACH, DON&apos;T TELL
          </p>
          <h1 className="font-display text-xl font-semibold tracking-tight text-fg-1 sm:text-2xl">
            The AI Learning Companion
          </h1>
        </div>
      </div>

      <div
        role="group"
        aria-label="Run progress meters"
        className="flex flex-wrap items-center gap-2"
      >
        <Meter
          Icon={MessageSquare}
          label="Turns"
          used={turnsUsed}
          max={MAX_TURNS}
          tone="bg-brand-400"
          srText={`Turns used: ${turnsUsed}/${MAX_TURNS}`}
        />
        <Meter
          Icon={Lightbulb}
          label="Hints"
          used={hintsUsed}
          max={MAX_HINTS}
          tone="bg-amber-400"
          srText={`Hints used: ${hintsUsed}/${MAX_HINTS}`}
        />
        <Meter
          Icon={CircleHelp}
          label="Clarify"
          used={clarificationUsed ? 1 : 0}
          max={1}
          tone="bg-sky-400"
          display={clarificationUsed ? "Used" : "Available"}
          srText={`Clarification: ${clarificationUsed ? "Used" : "Available"}`}
        />
        {fallbackUsed && (
          <div className="glass inline-flex items-center gap-2 rounded-full border-amber-400/30 px-3.5 py-2 text-xs forced-colors:border-[CanvasText]">
            <span
              aria-hidden="true"
              className="h-2 w-2 rounded-full bg-amber-400"
            />
            <span className="text-amber-200">Rule-based fallback</span>
          </div>
        )}
      </div>
    </header>
  );
});
