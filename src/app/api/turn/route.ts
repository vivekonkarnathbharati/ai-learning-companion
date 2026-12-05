import { NextResponse } from "next/server";
import { processTurn } from "@/ai/tutorEngine";
import { VALID_ACTIONS, VALID_MISCONCEPTIONS } from "@/ai/validators";
import { createInitialState, MAX_TURNS } from "@/core/flow";
import type {
  ChatMessage,
  MisconceptionType,
  TurnRequest,
  TutorAction,
  TutorState,
} from "@/core/types";

export const maxDuration = 30;

const MAX_HISTORY_MESSAGES = 6;
const MAX_HISTORY_CONTENT_CHARS = 2000;
const MAX_BODY_BYTES = 20000;

function parseHistoryMessage(raw: unknown, index: number): ChatMessage | null {
  if (!raw || typeof raw !== "object") return null;
  const m = raw as Partial<ChatMessage>;
  if (
    (m.role !== "learner" && m.role !== "tutor") ||
    typeof m.content !== "string" ||
    typeof m.turnNumber !== "number"
  ) {
    return null;
  }
  const safeAction =
    typeof m.action === "string" && VALID_ACTIONS.has(m.action as TutorAction)
      ? (m.action as TutorAction)
      : undefined;

  return {
    id: typeof m.id === "string" ? m.id : `msg-${index}`,
    role: m.role,
    content: m.content.slice(0, MAX_HISTORY_CONTENT_CHARS),
    action: safeAction,
    turnNumber: m.turnNumber,
    isFallback: Boolean(m.isFallback),
  };
}

function sanitizeAndRecomputeState(raw: unknown): TutorState | null {
  if (!raw || typeof raw !== "object") return null;
  const s = raw as Partial<TutorState>;
  if (!Array.isArray(s.messages) || s.messages.length > MAX_HISTORY_MESSAGES) {
    return null;
  }

  const messages: ChatMessage[] = [];
  for (let i = 0; i < s.messages.length; i++) {
    const parsed = parseHistoryMessage(s.messages[i], i);
    if (!parsed) return null;
    messages.push(parsed);
  }

  const safeMisconception: MisconceptionType =
    typeof s.lastMisconception === "string" &&
    VALID_MISCONCEPTIONS.has(s.lastMisconception as MisconceptionType)
      ? (s.lastMisconception as MisconceptionType)
      : "NONE";

  const turnsUsed = messages.filter((m) => m.role === "learner").length;
  const hintsUsed = messages.filter(
    (m) => m.role === "tutor" && (m.action === "HINT_1" || m.action === "HINT_2")
  ).length;
  const clarificationUsed = messages.some(
    (m) => m.role === "tutor" && m.action === "CLARIFY"
  );
  const ended =
    turnsUsed >= MAX_TURNS ||
    messages.some(
      (m) =>
        m.role === "tutor" &&
        (m.action === "SUMMARY" || m.action === "REVEAL_AND_SUMMARY")
    );

  return {
    ...createInitialState(Boolean(s.isCustomTopic)),
    turnsUsed,
    hintsUsed,
    clarificationUsed,
    status: ended ? "completed" : "active",
    messages,
    lastMisconception: safeMisconception,
    summary: s.summary ?? null,
    fallbackUsed: Boolean(s.fallbackUsed),
  };
}

/**
 * Stateless POST /api/turn endpoint.
 * Enforces a 20 KB body limit, validates state, recomputes counters server-side,
 * and returns the updated state, reply, and trace. Stores and logs nothing.
 */
export async function POST(request: Request): Promise<NextResponse> {
  try {
    const rawBody = await request.text();
    if (rawBody.length > MAX_BODY_BYTES) {
      return NextResponse.json(
        { error: "Request body too large." },
        { status: 413 }
      );
    }
    let body: Partial<TurnRequest>;
    try {
      body = JSON.parse(rawBody) as Partial<TurnRequest>;
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 }
      );
    }
    if (!body || typeof body.input !== "string") {
      return NextResponse.json(
        { error: "Invalid request payload." },
        { status: 400 }
      );
    }

    const verifiedState = sanitizeAndRecomputeState(body.state);
    if (!verifiedState) {
      return NextResponse.json(
        { error: "Invalid tutoring state." },
        { status: 400 }
      );
    }

    if (
      verifiedState.status === "completed" ||
      verifiedState.turnsUsed >= MAX_TURNS
    ) {
      return NextResponse.json(
        { error: "This run has already ended. Start a new run to continue." },
        { status: 400 }
      );
    }

    const result = await processTurn({
      state: verifiedState,
      input: body.input,
      explicitShowSolution: Boolean(body.explicitShowSolution),
    });

    return NextResponse.json(result, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to process turn right now. Please try again." },
      { status: 500 }
    );
  }
}
