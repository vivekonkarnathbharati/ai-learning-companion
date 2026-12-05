import { NextResponse } from "next/server";

/**
 * Health check endpoint confirming server readiness without exposing secrets.
 */
export async function GET(): Promise<NextResponse> {
  const configured = Boolean(process.env.GEMINI_API_KEY?.trim());
  const model = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";

  return NextResponse.json(
    {
      ok: true,
      aiConfigured: configured,
      model,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
