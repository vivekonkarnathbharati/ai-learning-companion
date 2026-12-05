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
| **Prompt-Injection & Leak Guardrails** | Regex pre-filter, hint leak detector, digit-free clarifying question check | [`src/ai/guardrails.ts`](src/ai/guardrails.ts) |
| **Server-Side API Key Protection** | `GEMINI_API_KEY` used only in Next.js `/api/turn` route | [`src/app/api/turn/route.ts`](src/app/api/turn/route.ts) |
| **Clearly Labelled Provider Fallback** | Rule-based evaluator & composer activated only on provider failure | [`src/ai/fallback.ts`](src/ai/fallback.ts) |
| **Accessible Tutoring UI** | Sticky problem, `aria-live="polite"`, focus-managed summary, Start New Run | [`src/components/TutorApp.tsx`](src/components/TutorApp.tsx) |
| **Automated Tests & CI** | 15 Vitest unit/guardrail tests + GitHub Actions CI | [`src/__tests__/flow.test.ts`](src/__tests__/flow.test.ts), [`.github/workflows/ci.yml`](.github/workflows/ci.yml) |

---

## Architecture

```mermaid
flowchart LR
    UI["TutorApp UI (Next.js)"] -->|POST /api/turn| API["/api/turn Route"]
    API --> Pre["Injection & Show-Solution Pre-Filter"]
    Pre --> Eval["Gemini Evaluator (JSON Schema)"]
    Eval -->|5 Rubric Booleans + Intent| SM["Pure State Machine (flow.ts)"]
    SM -->|Action + State| Comp["Gemini Composer"]
    Comp --> Guard["Leak & Clarification Guardrails"]
    Guard -->|Pass| UI
    Guard -->|Fail / Provider Error| FB["Labelled Rule-Based Fallback"]
    FB --> UI
```

---

## Setup & Local Development

1. **Clone and install:**
   ```bash
   git clone https://github.com/vivekonkarnathbharati/ai-learning-companion.git
   cd ai-learning-companion
   npm install
   ```
2. **Configure environment variables:**
   Copy `.env.example` to `.env.local` and set your server-side Gemini key:
   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   GEMINI_MODEL=gemini-3.5-flash-lite
   ```
3. **Run locally:**
   ```bash
   npm run dev
   ```
4. **Run verification suite:**
   ```bash
   npm run typecheck && npm run lint && npm test && npm run build
   ```
5. **Run live smoke test:**
   ```bash
   SMOKE_URL=https://ai-learning-companion-brown.vercel.app npm run smoke
   ```

---

## Known Limitations
- Scoped strictly to the supplied Binary Search Concept Card (`[3, 8, 12, 17, 23, 31, 38, 42, 56]`, target `31`).
- Stateless per-request design: refreshing the browser clears the current run (intentional to avoid storing any personal data).
