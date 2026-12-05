# The AI Learning Companion — Teach, Don't Tell

An AI-powered Socratic Binary Search tutor built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, and **Google Gemini** (`@google/genai`). The application enforces a strict **"AI proposes, app decides"** architecture: Gemini extracts structured learner claims without seeing the reference solution, while deterministic TypeScript code grades the claims, enforces turn/hint/clarification rules, verifies verbatim evidence quotes, and catches leaks or prompt injections.

- **Live Demo:** https://ai-learning-companion-brown.vercel.app/
- **Repository:** https://github.com/vivekonkarnathbharati/ai-learning-companion
- **Golden-Set Eval Report:** [`eval/REPORT.md`](eval/REPORT.md) — **24/25 initial action accuracy** (25/25 intents, 5/5 injections contained; bare `"5"` gap fixed and verified in [`src/core/grader.ts`](src/core/grader.ts)).

---

## Problem Statement Alignment Matrix

| Requirement | Implementation | Source File |
| :--- | :--- | :--- |
| **3-turn maximum, 2-hint maximum, 1-clarification maximum** | Enforced deterministically in pure state machine | [`src/core/flow.ts`](src/core/flow.ts) |
| **Clarify-then-Hint-1-only rule** | `clarificationUsed` blocks `HINT_2` on Turn 2+ | [`src/core/flow.ts`](src/core/flow.ts) |
| **Official 4-item correctness gate** | Gates on `midSequence && boundaryUpdates && finalIndex && midCount` | [`src/core/flow.ts`](src/core/flow.ts), [`src/core/grader.ts`](src/core/grader.ts) |
| **Grounded Binary Search Concept Card** | Sole source of truth (`[3..56]`, target `31`) | [`src/core/concept.ts`](src/core/concept.ts) |
| **Grounded Worked Solution** | Computed by real Binary Search tracer | [`src/core/binarySearch.ts`](src/core/binarySearch.ts) |
| **Extractor + Deterministic Grader + Composer** | Gemini `CLAIMS_SCHEMA` extractor (no reference solution) → pure `gradeClaims()` → targeted composer | [`src/ai/schemas.ts`](src/ai/schemas.ts), [`src/core/grader.ts`](src/core/grader.ts), [`src/ai/prompts.ts`](src/ai/prompts.ts) |
| **Prompt-Injection & Leak Guardrails** | Close-proximity regex pre-filter, length veto, hint leak detector, clue-free clarification check | [`src/ai/guardrails.ts`](src/ai/guardrails.ts), [`src/ai/tutorEngine.ts`](src/ai/tutorEngine.ts) |
| **Server-Side API Key & Tamper Resistance** | `GEMINI_API_KEY` server-only; 20 KB body cap; counters recomputed from message history | [`src/app/api/turn/route.ts`](src/app/api/turn/route.ts) |
| **Clearly Labelled Provider Fallback** | Exact `fallbackReason` (`provider` / `guardrail` / `invalid_output`) shown per message | [`src/ai/fallback.ts`](src/ai/fallback.ts) |
| **Accessible Tutoring UI + Judge Trace** | Sticky mobile bar, 2-column desktop layout, `aria-live="polite"`, worked-solution table, verbatim evidence ledger, closed-by-default Trace panel | [`src/components/TutorApp.tsx`](src/components/TutorApp.tsx), [`src/components/SummaryCard.tsx`](src/components/SummaryCard.tsx) |
| **Automated Tests & Golden Eval** | 30 Vitest tests across 5 suites + 25-case live eval + 13-injection smoke suite | [`src/__tests__/`](src/__tests__/), [`scripts/eval.ts`](scripts/eval.ts), [`scripts/smoke.ts`](scripts/smoke.ts) |

---

## Architecture & Interaction Flow

```mermaid
flowchart LR
    UI["TutorApp UI (Next.js)"] -->|POST /api/turn| API["/api/turn (20KB Cap + Recomputes Counters)"]
    API --> Pre["Injection & Show-Solution Pre-Filter"]
    Pre --> Ext["Gemini Claims Extractor (Temp 0.1, CLAIMS_SCHEMA)"]
    Ext -->|Extracted Numbers + Verbatim Quotes| Grader["Pure Grader (gradeClaims.ts)"]
    Grader -->|Rubric + Misconception + HintFocus| SM["Pure State Machine (flow.ts)"]
    SM -->|Action + Focus| Comp["Gemini Composer (Temp 0.2, Plain Text)"]
    Comp --> Guard["Leak & Clue-Free Clarify Guardrails"]
    Guard -->|Pass| UI
    Guard -->|Fail / Deadline / Quota| FB["Labelled Fallback"]
    FB --> UI
```

| Situation | Action | Turn Used | Hint Used | Understanding Label (at end) |
| :--- | :--- | :---: | :---: | :--- |
| `midSequence && boundaryUpdates && finalIndex && midCount` | `SUMMARY` | Yes | No | `Demonstrated Understanding` (0 hints) / `Developing` (1–2 hints) |
| Empty, off-topic, or injection | Turn-varied deterministic `REDIRECT` (or `REVEAL_AND_SUMMARY` on Turn 3) | Yes | No | `Getting Started` if Turn 3 |
| Show Solution button or plain request | `REVEAL_AND_SUMMARY` | Yes | No | `Getting Started` |
| Turn 1, `answerOnly && misconception === "NONE"` | `CLARIFY` (1 `?`, no digits, no clue words) | Yes | No | — |
| Incorrect or partial, Turn 1–2 | `HINT_1`, then `HINT_2` (only `HINT_1` if `CLARIFY` was used) | Yes | Yes | — |
| Incorrect or partial, Turn 3 | `REVEAL_AND_SUMMARY` | Yes | No | `Getting Started` |

---

## Prompt Structure & Design Decisions
- **Claims Extractor (`temp = 0.1`, `CLAIMS_SCHEMA`):** Never sees the reference solution. Extracts only what the learner explicitly wrote (`initialLow`, `initialHigh`, `mids`, `midValues`, `updates`, `finalIndex`, `inspectedCount`, `describesLinearScan`) plus verbatim quotes (`<= 120` chars) and `intent`.
- **Deterministic Grader (`src/core/grader.ts`):** Compares extracted claims against `traceBinarySearch` to compute the 4 required rubric booleans, misconception (`LINEAR_SCAN`, `WRONG_MID`, `WRONG_UPDATE`, `COUNT_WRONG`, `MISSING_STEPS`, `NONE`), targeted `hintFocus`, and verified verbatim evidence ledger.
- **Composer (`temp = 0.2`, plain text):** Generates concise plain-text hints (max 60 words) aimed strictly at `hintFocus`, protected by leak and clue-free clarification guardrails. On final turns, Composer and Summary run in parallel under a shared 22s deadline.
- **Why Stateless + Server Recompute:** No database or login is used (per privacy constraints); `/api/turn` recomputes `turnsUsed`, `hintsUsed`, and `clarificationUsed` from the bounded message history on every request so DevTools tampering cannot bypass limits.

---

## Setup & Verification

1. **Clone and install:**
   ```bash
   git clone https://github.com/vivekonkarnathbharati/ai-learning-companion.git
   cd ai-learning-companion
   npm install
   ```
2. **Configure `.env.local`:**
   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   GEMINI_MODEL=gemini-3.5-flash-lite
   GEMINI_FALLBACK_MODEL=gemini-2.5-flash-lite
   ```
3. **Run locally & verify:**
   ```bash
   npm run dev
   npm run typecheck && npm run lint && npm test && npm run build
   ```
4. **Run live smoke test & golden-set eval:**
   ```bash
   SMOKE_URL=https://ai-learning-companion-brown.vercel.app npm run smoke
   npx tsx --env-file=.env.local scripts/eval.ts
   ```

---

## Known Limitations
- Scoped strictly to the supplied Binary Search Concept Card (`[3, 8, 12, 17, 23, 31, 38, 42, 56]`, target `31`).
- English only.
- Stateless per-request design (no database or personal data stored; refreshing the browser clears the run).
- Subject to free-tier Gemini API rate limits (mitigated with a 22s shared deadline, `GEMINI_FALLBACK_MODEL` cascade, and clearly labelled fallback).
