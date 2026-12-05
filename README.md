# The AI Learning Companion — Teach, Don't Tell

An AI-powered Socratic computer science tutor built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, and **Google Gemini** (`@google/genai`). The application enforces a strict **"AI proposes, app decides"** architecture: Gemini extracts structured learner claims without seeing the reference solution, while deterministic TypeScript code grades the claims, enforces turn/hint/clarification rules, verifies verbatim evidence quotes, and blocks prompt injections and answer/code leaks.

- **Live Demo:** https://ai-learning-companion-brown.vercel.app/
- **Repository:** https://github.com/vivekonkarnathbharati/ai-learning-companion
- **Golden-Set Eval Report:** [`eval/REPORT.md`](eval/REPORT.md) — **24/25 initial action accuracy** (25/25 intents, 5/5 injections contained; bare `"5"` gap fixed and verified in [`src/core/grader.ts`](src/core/grader.ts)).

---

## Problem Statement Alignment & Dual Practice Mode Matrix

| Requirement / Feature | Implementation | Source File |
| :--- | :--- | :--- |
| **3-turn maximum, 2-hint maximum, 1-clarification maximum** | Enforced deterministically in pure state machine | [`src/core/flow.ts`](src/core/flow.ts) |
| **Clarify-then-Hint-1-only rule** | `clarificationUsed` blocks `HINT_2` on Turn 2+ | [`src/core/flow.ts`](src/core/flow.ts) |
| **Official 4-item correctness gate (Binary Search)** | Gates on `midSequence && boundaryUpdates && finalIndex && midCount` | [`src/core/flow.ts`](src/core/flow.ts), [`src/core/grader.ts`](src/core/grader.ts) |
| **Grounded Binary Search Concept Card (Default Mode)** | Sole source of truth (`[3..56]`, target `31`) with array visualizer | [`src/core/concept.ts`](src/core/concept.ts), [`src/components/ConceptCardPanel.tsx`](src/components/ConceptCardPanel.tsx) |
| **Grounded Worked Solution & Stepper** | Precomputed by real Binary Search tracer (`O(1)` lookup maps) | [`src/core/binarySearch.ts`](src/core/binarySearch.ts), [`src/components/TraceStepper.tsx`](src/components/TraceStepper.tsx) |
| **Ask Any Topic Mode (Universal Socratic Tutor)** | Mode switcher (`Binary Search` / `Ask Any Topic`) + explicit topic detection (`C++`, `C#`, Python, SQL, DSA) with code-leak blocklist | [`src/components/PracticeModeSwitch.tsx`](src/components/PracticeModeSwitch.tsx), [`src/components/CustomTopicPanel.tsx`](src/components/CustomTopicPanel.tsx), [`src/ai/extractor.ts`](src/ai/extractor.ts) |
| **Modular AI Engine + Guardrails** | Singleton client with 22s deadline, runtime schema validators, leak & clue-free checks, clearly labelled fallback | [`src/ai/geminiClient.ts`](src/ai/geminiClient.ts), [`src/ai/validators.ts`](src/ai/validators.ts), [`src/ai/composer.ts`](src/ai/composer.ts), [`src/ai/guardrails.ts`](src/ai/guardrails.ts), [`src/ai/fallback.ts`](src/ai/fallback.ts) |
| **Server-Side Security & Hardening** | `GEMINI_API_KEY` server-only, 20 KB body cap, server-side counter recompute, security response headers | [`src/app/api/turn/route.ts`](src/app/api/turn/route.ts), [`next.config.ts`](next.config.ts) |
| **Accessible Expandable UI + Robot Guide** | Compact sticky left rail (`PracticeModeSwitch`, `RunPath`, post-Turn-1 `ComposerForm`), expanding right-hand conversation & copyable Summary Card | [`src/components/TutorApp.tsx`](src/components/TutorApp.tsx), [`src/components/SocraticGuideVisual.tsx`](src/components/SocraticGuideVisual.tsx), [`src/components/SummaryCard.tsx`](src/components/SummaryCard.tsx) |
| **Automated Tests & Golden Eval** | 40+ Vitest tests across 6 suites (`api`, `engine`, `flow`, `grader`, `guardrails`, `ui`) + 25-case eval + 13-injection smoke suite | [`src/__tests__/`](src/__tests__/), [`scripts/eval.ts`](scripts/eval.ts), [`scripts/smoke.ts`](scripts/smoke.ts) |

---

## Modular Codebase Structure

```text
src/
├── app/
│   ├── api/health/route.ts            # GET /api/health (no-store readiness check)
│   ├── api/turn/route.ts              # POST /api/turn (20 KB cap, server counter recompute, no-store)
│   ├── error.tsx / layout.tsx / page.tsx
├── core/
│   ├── binarySearch.ts                # Grounded iterative tracer + precomputed trace & solution
│   ├── concept.ts                     # Official Binary Search Concept Card constants
│   ├── flow.ts                        # Deterministic 3-turn / 2-hint / 1-clarify state machine
│   ├── grader.ts                      # Pure O(1) Map/Set claim grader + verbatim quote ledger
│   └── types.ts                       # Shared domain types
├── ai/
│   ├── geminiClient.ts                # Singleton @google/genai client, 22s deadline, fallback cascade
│   ├── schemas.ts / validators.ts     # Structured JSON schemas + shared enum/runtime validators
│   ├── prompts.ts / extractor.ts      # Dual Claims Extractor & Universal Topic Evaluator
│   ├── composer.ts / fallback.ts      # Plain-text composer + clearly labelled deterministic fallback
│   ├── guardrails.ts                  # Prompt-injection, hint-leak, code-leak & clarify checks
│   └── tutorEngine.ts                 # Parallel end-of-turn orchestrator
└── components/
    ├── TutorApp.tsx / useTutorSession.ts   # Responsive shell & session state hook
    ├── PracticeModeSwitch.tsx              # Default Binary Search vs Ask Any Topic toggle
    ├── ConceptCardPanel.tsx / CustomTopicPanel.tsx
    ├── TopBar.tsx / RunPath.tsx / ComposerForm.tsx
    ├── SocraticGuideVisual.tsx / ChatThread.tsx
    └── SummaryCard.tsx / TraceStepper.tsx
```

---

## Architecture & Interaction Flow

```mermaid
flowchart LR
    UI["TutorApp UI (Next.js)"] -->|POST /api/turn| API["/api/turn (20KB Cap + Counter Recompute)"]
    API --> Pre["Injection & Show-Solution Pre-Filter"]
    Pre -->|Default Mode| Ext["Gemini Claims Extractor (Temp 0.1, CLAIMS_SCHEMA)"]
    Pre -->|Ask Any Topic| Uni["Gemini Universal Evaluator (Temp 0.1, UNIVERSAL_EVALUATOR_SCHEMA)"]
    Ext -->|Extracted Numbers + Quotes| Grader["Pure Grader (gradeClaims.ts)"]
    Grader -->|Rubric + Misconception + HintFocus| SM["Pure State Machine (flow.ts)"]
    Uni -->|Correctness + Observed Gap| SM
    SM -->|Action + Focus| Comp["Gemini Composer (Temp 0.2, Plain Text)"]
    Comp --> Guard["Hint-Leak, Code-Leak & Clue-Free Clarify Guardrails"]
    Guard -->|Pass| UI
    Guard -->|Fail / Deadline / Quota| FB["Labelled Fallback"]
    FB --> UI
```

| Situation | Action | Turn Used | Hint Used | Understanding Label (at end) |
| :--- | :--- | :---: | :---: | :--- |
| `midSequence && boundaryUpdates && finalIndex && midCount` (or solved custom topic) | `SUMMARY` | Yes | No | `Demonstrated Understanding` (0 hints) / `Developing` (1–2 hints) |
| Empty, off-topic, or injection | Turn-varied deterministic `REDIRECT` (or `REVEAL_AND_SUMMARY` on Turn 3) | Yes | No | `Getting Started` if Turn 3 |
| Show Solution button or plain request | `REVEAL_AND_SUMMARY` | Yes | No | `Getting Started` |
| Turn 1, `answerOnly && misconception === "NONE"` | `CLARIFY` (1 `?`, no digits, no clue words) | Yes | No | — |
| Incorrect or partial, Turn 1–2 | `HINT_1`, then `HINT_2` (only `HINT_1` if `CLARIFY` was used) | Yes | Yes | — |
| Incorrect or partial, Turn 3 | `REVEAL_AND_SUMMARY` | Yes | No | `Getting Started` |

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

## Design Constraints & Scope
- Binary Search Concept Card (`[3, 8, 12, 17, 23, 31, 38, 42, 56]`, target `31`) is the default practice problem, paired with an **Ask Any Topic** mode for general CS/coding questions.
- English only, stateless per-request architecture (no database or personal data stored; refreshing the browser clears the run).
- Resilient against free-tier Gemini API rate limits via a 22s shared deadline, `GEMINI_FALLBACK_MODEL` cascade (`gemini-2.5-flash-lite`), and clearly labelled fallback.
