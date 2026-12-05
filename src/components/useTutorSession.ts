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
import { createInitialState } from "@/core/flow";
import type { TurnResponse, TurnTrace, TutorState } from "@/core/types";

/**
 * Custom hook managing Socratic tutoring session state, API turn submission,
 * mode switching, keyboard shortcuts, and scroll/focus accessibility.
 */
export function useTutorSession() {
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
          body: JSON.stringify({ state, input, explicitShowSolution }),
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
        if (data.trace) setTraces((prev) => [...prev, data.trace]);
        setInput("");
        if (data.state.status === "active") {
          setTimeout(() => textareaRef.current?.focus(), 0);
        }
      } catch (err) {
        if (currentRun !== runId.current) return;
        setError(
          err instanceof Error ? err.message : "Something went wrong. Try again."
        );
      } finally {
        if (currentRun === runId.current) setLoading(false);
      }
    },
    [loading, isCompleted, state, input]
  );

  const resetRun = useCallback((custom: boolean): void => {
    runId.current += 1;
    setLoading(false);
    setState(createInitialState(custom));
    setTraces([]);
    setInput("");
    setError(null);
    setShowPresets(false);
  }, []);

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
    resetRun(isCustomMode);
  }, [resetRun, isCustomMode]);

  const handleSwitchMode = useCallback(
    (custom: boolean): void => {
      if (custom === isCustomMode && state.turnsUsed === 0) return;
      resetRun(custom);
    },
    [resetRun, isCustomMode, state.turnsUsed]
  );

  const handleTogglePresets = useCallback((): void => {
    setShowPresets((p) => !p);
  }, []);

  const handleSelectPreset = useCallback((text: string): void => {
    setInput(text);
    setShowPresets(false);
    textareaRef.current?.focus();
  }, []);

  return {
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
  };
}
