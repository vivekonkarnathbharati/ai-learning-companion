"use client";

import { MessageSquareText, Sparkles, Trophy } from "lucide-react";

const GUIDE_STEPS = [
  {
    step: "01",
    title: "Explain Your Trace",
    desc: "Type how Binary Search locates 31 in the box below.",
    Icon: MessageSquareText,
    delay: "0s",
  },
  {
    step: "02",
    title: "Guided Hints (Max 2)",
    desc: "If stuck, the AI diagnoses gaps and nudges—never spoils.",
    Icon: Sparkles,
    delay: "0.9s",
  },
  {
    step: "03",
    title: "Summary & Stepper",
    desc: "Earn your understanding label and inspect the trace.",
    Icon: Trophy,
    delay: "1.8s",
  },
] as const;

/**
 * Lightweight (<4 KB) animated SVG/CSS guide shown in the empty conversation
 * space before Turn 1 to orient learners without spoiling any solution steps.
 */
export function SocraticGuideVisual() {
  return (
    <div
      aria-label="How this Socratic tutor works"
      className="my-auto flex flex-col items-center justify-center gap-4 px-2 py-6"
    >
      {/* Animated Socratic AI pulse orb */}
      <div className="relative flex h-14 w-14 items-center justify-center">
        <span
          aria-hidden="true"
          className="absolute inset-0 rounded-full bg-brand-500/25 blur-md motion-safe:animate-pulse"
        />
        <span
          aria-hidden="true"
          className="absolute inset-1 rounded-full border border-cyan-glow/40 motion-safe:animate-ping [animation-duration:2.8s]"
        />
        <div className="relative grid h-11 w-11 place-items-center rounded-2xl border border-brand-400/40 bg-linear-to-br from-brand-500/30 to-cyan-glow/20 text-cyan-glow shadow-[0_0_24px_-4px_rgb(34_211_238/0.55)]">
          <Sparkles className="h-5 w-5" aria-hidden="true" />
        </div>
      </div>

      <p className="text-center font-display text-sm font-semibold text-fg-1">
        How your 3-turn session works
      </p>

      {/* 3-step animated flow cards */}
      <ol className="grid w-full max-w-xl grid-cols-1 gap-2.5 sm:grid-cols-3">
        {GUIDE_STEPS.map(({ step, title, desc, Icon, delay }) => (
          <li
            key={step}
            style={{ animationDelay: delay }}
            className="glass rounded-xl p-3 text-left forced-colors:border-[CanvasText] motion-safe:animate-rise"
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-semibold text-brand-300">
                {step}
              </span>
              <Icon className="h-3.5 w-3.5 text-cyan-glow" aria-hidden="true" />
            </div>
            <p className="mt-1.5 text-xs font-semibold text-fg-1">{title}</p>
            <p className="mt-0.5 text-xs leading-relaxed text-fg-2">{desc}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}
