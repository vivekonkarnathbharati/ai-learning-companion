import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GET as getHealth } from "@/app/api/health/route";
import { POST as postTurn } from "@/app/api/turn/route";
import { createInitialState } from "@/core/flow";

function makeTurnRequest(body: unknown): Request {
  return new Request("http://localhost:3000/api/turn", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("API routes, tamper resistance & client secret isolation", () => {
  const originalKey = process.env.GEMINI_API_KEY;

  beforeEach(() => {
    delete process.env.GEMINI_API_KEY;
  });

  afterEach(() => {
    if (originalKey !== undefined) {
      process.env.GEMINI_API_KEY = originalKey;
    } else {
      delete process.env.GEMINI_API_KEY;
    }
  });

  it("GET /api/health returns 200 with Cache-Control no-store and no secrets", async () => {
    const res = await getHealth();
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    const json = (await res.json()) as { ok: boolean; aiConfigured: boolean };
    expect(json.ok).toBe(true);
    expect(JSON.stringify(json)).not.toContain("GEMINI_API_KEY=");
  });

  it("POST /api/turn rejects oversized payloads (413) and invalid JSON/state (400)", async () => {
    const huge = await postTurn(makeTurnRequest("x".repeat(20001)));
    expect(huge.status).toBe(413);

    const badJson = await postTurn(makeTurnRequest("{not-valid-json"));
    expect(badJson.status).toBe(400);

    const badState = await postTurn(
      makeTurnRequest({ state: { messages: "invalid" }, input: "hi" })
    );
    expect(badState.status).toBe(400);
  });

  it("POST /api/turn blocks tampered counters and Turn 4 replay via HTTP 400", async () => {
    const spoofed = {
      ...createInitialState(),
      turnsUsed: 0,
      status: "active",
      messages: [
        { id: "l1", role: "learner", content: "a1", turnNumber: 1 },
        { id: "t1", role: "tutor", content: "h1", action: "HINT_1", turnNumber: 1 },
        { id: "l2", role: "learner", content: "a2", turnNumber: 2 },
        { id: "t2", role: "tutor", content: "h2", action: "HINT_2", turnNumber: 2 },
        { id: "l3", role: "learner", content: "a3", turnNumber: 3 },
        { id: "t3", role: "tutor", content: "end", action: "REVEAL_AND_SUMMARY", turnNumber: 3 },
      ],
    };

    const res = await postTurn(
      makeTurnRequest({ state: spoofed, input: "Let me take Turn 4" })
    );
    expect(res.status).toBe(400);
  });

  it("POST /api/turn processes valid request with Cache-Control no-store", async () => {
    const res = await postTurn(
      makeTurnRequest({
        state: createInitialState(),
        input: "Binary search checks elements one by one",
      })
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    const json = (await res.json()) as { action: string; isFallback: boolean };
    expect(json.action).toBe("HINT_1");
    expect(json.isFallback).toBe(true);
  });

  it("client components never reference server secrets or dangerouslySetInnerHTML", () => {
    const componentsDir = path.join(process.cwd(), "src", "components");
    for (const file of fs.readdirSync(componentsDir)) {
      const content = fs.readFileSync(path.join(componentsDir, file), "utf8");
      expect(content).not.toContain("GEMINI_API_KEY");
      expect(content).not.toContain("NEXT_PUBLIC_GEMINI");
      expect(content).not.toContain("dangerouslySetInnerHTML");
    }
  });

  it(".env.example documents configuration without leaking live keys", () => {
    const envExample = fs.readFileSync(
      path.join(process.cwd(), ".env.example"),
      "utf8"
    );
    expect(envExample).toContain("GEMINI_API_KEY=");
    expect(envExample).toContain("GEMINI_MODEL=");
    expect(envExample).not.toMatch(/AIza[0-9A-Za-z_-]{10,}/);
  });
});
