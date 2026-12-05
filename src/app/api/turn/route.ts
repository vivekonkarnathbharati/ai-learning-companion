import { NextResponse } from "next/server";
import { processTurn } from "@/ai/tutorEngine";
import { MAX_TURNS } from "@/core/flow";
import type { TurnRequest } from "@/core/types";

/**
 * Stateless POST /api/turn endpoint.
 * Evaluates a learner turn, enforces state-machine limits, and returns
 * the updated state and tutor reply. Stores and logs nothing.
 */
export async function POST(request: Request): Promise<NextResponse> {
  try {
    const body = (await request.json()) as Partial<TurnRequest>;

    if (!body || !body.state || typeof body.input !== "string") {
      return NextResponse.json(
        { error: "Invalid request payload. Expected { state, input }." },
        { status: 400 }
      );
    }

    if (
      body.state.status === "completed" ||
      body.state.turnsUsed >= MAX_TURNS
    ) {
      return NextResponse.json(
        { error: "This run has already ended. Start a new run to continue." },
        { status: 400 }
      );
    }

    const result = await processTurn({
      state: body.state,
      input: body.input,
      explicitShowSolution: Boolean(body.explicitShowSolution),
    });

    return NextResponse.json(result);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to process turn.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
