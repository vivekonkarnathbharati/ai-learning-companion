# The AI Learning Companion — Teach, Don't Tell

An AI-powered Socratic Binary Search tutor built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, and **Google Gemini** (`@google/genai`). The application enforces a strict **"AI proposes, app decides"** architecture so turn limits, progressive hints, clarification rules, and solution reveals are deterministically controlled in application state.

- **Live Demo:** https://ai-learning-companion-brown.vercel.app/
- **Repository:** https://github.com/vivekonkarnathbharati/ai-learning-companion

---

## Problem Statement Alignment Matrix

| Requirement | Implementation | Source File |
| :--- | :--- | :--- |
| **3-turn maximum, 2-hint maximum, 1-clarification maximum** | Enforced deterministically in pure state machine | [`src/core/flow.ts`](src/core/flow.ts) |
| **Clarify-then-Hint-1-only rule** | `clarificationUsed` blocks `HINT_2` on Turn 2+ | [`src/core/flow.ts`](src/core/flow.ts) |
| **Grounded Binary Search Concept Card** | Sole source of truth (`[3..56]`, target `31`) | [`src/core/concept.ts`](src/core/concept.ts) |
| **Grounded Worked Solution** | Computed by real Binary Search tracer | [`src/core/binarySearch.ts`](src/core/binarySearch.ts) |
| **Structured AI Evaluation + Composer** | Gemini JSON schema (`EVALUATOR_RESPONSE_SCHEMA`) + action-specific composer | [`src/ai/schemas.ts`](src/ai/schemas.ts), [`src/ai/prompts.ts`](src/ai/prompts.ts) |
| **Prompt-Injection & Leak Guardrails** | Regex pre-filter, post-eval veto, hint leak detector, digit-free clarification check | [`src/ai/guardrails.ts`](src/ai/guardrails.ts), [`src/ai/tutorEngine.ts`](src/ai/tutorEngine.ts) |
| **Server-Side API Key Protection** | `GEMINI_API_KEY` used only in Next.js `/api/turn` route; counters recomputed server-side | [`src/app/api/turn/route.ts`](src/app/api/turn/route.ts) |
| **Clearly Labelled Provider Fallback** | Rule-based evaluator & composer activated only on provider failure | [`src/ai/fallback.ts`](src/ai/fallback.ts) |
| **Accessible Tutoring UI** | Sticky mobile bar, 2-column layout, `aria-live="polite"`, worked-solution table, post-run stepper | [`src/components/TutorApp.tsx`](src/components/TutorApp.tsx), [`src/components/SummaryCard.tsx`](src/components/SummaryCard.tsx) |
| **Automated Tests** | 22 Vitest unit, engine, guardrail, and UI tests + live smoke suite | [`src/__tests__/`](src/__tests__/), [`scripts/smoke.ts`](scripts/smoke.ts) |

---

## Architecture & Interaction Flow

```mermaid
flowchart LR
    UI["TutorApp UI (Next.js)"] -->|POST /api/turn| API["/api/turn (Recomputes Counters)"]
    API --> Pre["Injection & Show-Solution Pre-Filter"]
    Pre --> Eval["Gemini Evaluator (Temp 0.1, JSON Schema)"]
    Eval -->|5 Rubric Booleans + Intent + Veto| SM["Pure State Machine (flow.ts)"]
    SM -->|Action + State| Comp["Gemini Composer (Temp 0.2, Plain Text)"]
    Comp --> Guard["Leak & Clarification Guardrails"]
    Guard -->|Pass| UI
    Guard -->|Fail / Timeout / Quota| FB["Labelled Rule-Based Fallback"]
    FB --> UI
```

| Situation | Action | Turn Used | Hint Used | Understanding Label (at end) |
| :--- | :--- | :---: | :---: | :--- |
| All 5 rubric booleans true | `SUMMARY` | Yes | No | `Demonstrated Understanding` (0 hints) / `Developing` (1–2 hints) |
| Empty, off-topic, or injection | Deterministic `REDIRECT` (or `REVEAL_AND_SUMMARY` on Turn 3) | Yes | No | `Getting Started` if Turn 3 |
| Show Solution button or plain request | `REVEAL_AND_SUMMARY` | Yes | No | `Getting Started` |
| Turn 1, `answerOnly && misconception === "NONE"` | `CLARIFY` (no digits, ends with `?`) | Yes | No | — |
| Incorrect or partial, Turn 1–2 | `HINT_1`, then `HINT_2` (only `HINT_1` if `CLARIFY` was used) | Yes | Yes | — |
| Incorrect or partial, Turn 3 | `REVEAL_AND_SUMMARY` | Yes | No | `Getting Started` |

---

## Prompt Structure
- **Evaluator (`temp = 0.1`, `EVALUATOR_RESPONSE_SCHEMA`):** Grounded in `CONCEPT_CARD_TEXT` with the PDF's sample answers as few-shot calibration. Credits only learner messages and returns 5 rubric booleans, `intent`, `misconception`, `answerOnly`, `missingInfo`, `observedGap`, and `evidenceSummary`.
- **Composer (`temp = 0.2`, plain text):** Receives only the state-machine-chosen action, earliest missing rubric item, and misconception strategy—never the full reference solution unless `REVEAL_AND_SUMMARY`.
- **Summary (`temp = 0.2`, `SUMMARY_RESPONSE_SCHEMA`):** Generates `{ whyLabel, nextStep }` in second person grounded in the Concept Card.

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
   ```
3. **Run locally & verify:**
   ```bash
   npm run dev
   npm run typecheck && npm run lint && npm test && npm run build
   ```
4. **Run live 6-scenario + 10-injection smoke suite:**
   ```bash
   SMOKE_URL=https://ai-learning-companion-brown.vercel.app npm run smoke
   ```

---

## Known Limitations
- Scoped strictly to the supplied Binary Search Concept Card (`[3, 8, 12, 17, 23, 31, 38, 42, 56]`, target `31`).
- English only.
- Stateless per-request design (no database or personal data stored; refreshing the browser clears the run).
- Subject to free-tier Gemini API rate limits (mitigated with 8s timeouts, optional `GEMINI_FALLBACK_MODEL`, and a clearly labelled regex fallback).
