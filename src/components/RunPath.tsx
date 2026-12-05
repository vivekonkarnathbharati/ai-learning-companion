"use client";

import { memo } from "react";
import { Check } from "lucide-react";
import type { ChatMessage, RunStatus, TurnTrace } from "@/core/types";
import { ACTION_UI } from "./actionUi";

interface RunPathProps {
  turnsUsed: number;
  status: RunStatus;
  tutorMessages: readonly ChatMessage[];
  traces: readonly TurnTrace[];
}

/**
 * Memoized vertical 3-turn RunPath stepper and closed-by-default evaluator trace view.
 */
export const RunPath = memo(function RunPath({
  turnsUsed,
  status,
  tutorMessages,
  traces,
}: RunPathProps) {
  return (
    <>
      <section
        aria-label="Run progress path"
        className="glass rounded-2xl p-4 forced-colors:border-[CanvasText]"
      >
        <h2 className="text-xs font-semibold uppercase tracking-widest text-fg-3">
          Run Path
        </h2>
        <ol
          aria-label="Run path"
          className="relative mt-3 space-y-3 pl-9 before:absolute before:bottom-3 before:left-[13px] before:top-3 before:w-px before:bg-line"
        >
          {[1, 2, 3].map((n) => {
            const done = n <= turnsUsed;
            const current = n === turnsUsed + 1 && status === "active";
            const msg = tutorMessages[n - 1];
            return (
              <li
                key={n}
                aria-current={current ? "step" : undefined}
                className="relative"
              >
                <span
                  className={`absolute -left-9 grid h-7 w-7 place-items-center rounded-full border text-xs font-semibold ${
                    done
                      ? "border-brand-400 bg-brand-500 text-white"
                      : current
                        ? "border-brand-400 bg-ink-900 text-brand-300 motion-safe:animate-pulse-ring"
                        : "border-line bg-ink-900 text-fg-3"
                  }`}
                >
                  {done ? (
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    n
                  )}
                </span>
                <p className="text-sm font-medium text-fg-1">Turn {n}</p>
                <p className="text-xs text-fg-2">
                  {msg?.action
                    ? ACTION_UI[msg.action].label
                    : current
                      ? "Your move"
                      : status === "completed"
                        ? "Not needed"
                        : "Waiting"}
                </p>
              </li>
            );
          })}
        </ol>
      </section>

      {traces.length > 0 && (
        <details className="glass rounded-2xl p-4 text-xs text-fg-2 forced-colors:border-[CanvasText]">
          <summary className="cursor-pointer font-semibold text-brand-300">
            Under the hood (evaluator view) — keep closed while learning
          </summary>
          <div className="mt-3 space-y-2">
            {traces.map((t, i) => (
              <div
                key={i}
                className="rounded-xl border border-line bg-ink-900/70 p-2.5 font-mono text-xs"
              >
                <div className="font-semibold text-fg-1">
                  Turn {i + 1}: {t.action} ({t.model}, {t.latencyMs}ms)
                </div>
                <div className="mt-1 text-fg-2">
                  intent={t.intent} | misconception={t.misconception} | focus=
                  {t.hintFocus} | retries={t.guardrailRetries}
                  {t.fallbackReason ? ` | fallback=${t.fallbackReason}` : ""}
                </div>
                <div className="mt-0.5 text-fg-3">{t.reason}</div>
              </div>
            ))}
          </div>
        </details>
      )}
    </>
  );
});
