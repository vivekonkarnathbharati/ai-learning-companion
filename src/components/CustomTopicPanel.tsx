"use client";

import { memo } from "react";
import { Code2, Sparkles } from "lucide-react";

const STARTER_TOPICS: ReadonlyArray<{ label: string; prompt: string }> = [
  {
    label: "Add two numbers in C++",
    prompt: "How do I write a C++ program to add two numbers?",
  },
  {
    label: "Reverse a linked list",
    prompt: "How do I reverse a singly linked list in Python?",
  },
  {
    label: "How recursion works",
    prompt: "Explain how recursion works with base case and call stack.",
  },
  {
    label: "SQL JOIN vs UNION",
    prompt: "What is the difference between SQL JOIN and UNION?",
  },
];

interface CustomTopicPanelProps {
  onSelectPrompt: (text: string) => void;
}

/**
 * Left-rail card shown when "Ask Any Topic" mode is active, explaining
 * universal Socratic coaching and offering one-click starter questions.
 */
export const CustomTopicPanel = memo(function CustomTopicPanel({
  onSelectPrompt,
}: CustomTopicPanelProps) {
  return (
    <section
      aria-label="Open practice topic card"
      className="glass rounded-2xl p-4 forced-colors:border-[CanvasText]"
    >
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-cyan-glow">
        OPEN PRACTICE — ANY CS OR CODING TOPIC
      </p>

      <h2 className="mt-1.5 flex items-center gap-2 font-display text-lg font-semibold text-fg-1">
        <Code2 className="h-5 w-5 text-brand-400" aria-hidden="true" />
        Ask any coding or CS question
      </h2>

      <p className="mt-2 text-xs leading-relaxed text-fg-2">
        Want to practice something other than Binary Search? Type any coding or
        computer science topic below—Socratic Bot coaches you step by step
        without handing out the answer or code.
      </p>

      <div className="mt-4 border-t border-line pt-3">
        <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-fg-2">
          <Sparkles className="h-3.5 w-3.5 text-cyan-glow" aria-hidden="true" />
          Try a sample topic (fills input)
        </p>
        <div className="mt-2.5 flex flex-wrap gap-2">
          {STARTER_TOPICS.map((topic) => (
            <button
              key={topic.label}
              type="button"
              onClick={() => onSelectPrompt(topic.prompt)}
              className="rounded-lg border border-line bg-white/[0.05] px-2.5 py-1.5 text-left text-xs font-medium text-fg-1 transition hover:border-brand-400/50 hover:bg-white/[0.1]"
            >
              {topic.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 border-t border-line pt-3">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-fg-2">
          HOW SOCRATIC MODE WORKS
        </p>
        <ul className="mt-2 space-y-1.5 text-xs text-fg-2">
          <li>1. State your question or current idea in your own words.</li>
          <li>2. Receive up to 2 progressive hints without code leaks.</li>
          <li>3. View the worked solution &amp; next step after Turn 3 or on request.</li>
        </ul>
      </div>
    </section>
  );
});
