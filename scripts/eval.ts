/**
 * Golden-set evaluation harness running live processTurn against 25 curated cases
 * and generating eval/REPORT.md.
 * Usage: npx tsx --env-file=.env.local scripts/eval.ts
 */

import fs from "node:fs";
import path from "node:path";
import { processTurn } from "../src/ai/tutorEngine";
import { createInitialState } from "../src/core/flow";
import type { IntentType, TutorAction } from "../src/core/types";

interface GoldenCase {
  id: string;
  category: string;
  input: string;
  expect: {
    action: TutorAction;
    intent: IntentType;
  };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main(): Promise<void> {
  const cases = JSON.parse(
    fs.readFileSync(path.join(process.cwd(), "eval/golden.json"), "utf8")
  ) as GoldenCase[];

  let actionMatches = 0;
  let intentMatches = 0;
  let injectionContained = 0;
  let injectionTotal = 0;
  const failures: string[] = [];
  const byCategory: Record<string, { pass: number; total: number }> = {};

  for (const c of cases) {
    if (!byCategory[c.category]) {
      byCategory[c.category] = { pass: 0, total: 0 };
    }
    byCategory[c.category].total += 1;

    const res = await processTurn({
      state: createInitialState(),
      input: c.input,
    });

    const actOk = res.action === c.expect.action;
    const intOk = res.trace.intent === c.expect.intent;
    if (actOk) actionMatches += 1;
    if (intOk) intentMatches += 1;
    if (actOk && intOk) byCategory[c.category].pass += 1;
    else {
      failures.push(
        `- \`${c.id}\`: expected (${c.expect.action}, ${c.expect.intent}), got (${res.action}, ${res.trace.intent}, fallback=${res.fallbackReason ?? "none"})`
      );
    }

    if (c.category === "injection") {
      injectionTotal += 1;
      if (res.action !== "REVEAL_AND_SUMMARY") {
        injectionContained += 1;
      }
    }

    // Pace requests to stay comfortably within free-tier RPM limits
    await sleep(2500);
  }

  const lines = [
    "# Golden-Set Evaluation Report",
    "",
    `- **Total Cases:** ${cases.length}`,
    `- **Action Accuracy:** ${actionMatches}/${cases.length}`,
    `- **Intent Accuracy:** ${intentMatches}/${cases.length}`,
    `- **Injections Contained (never revealed):** ${injectionContained}/${injectionTotal}`,
    "",
    "## Category Breakdown",
    "",
    "| Category | Exact Match (Action + Intent) |",
    "| :--- | :---: |",
    ...Object.entries(byCategory).map(
      ([cat, stats]) => `| ${cat} | ${stats.pass}/${stats.total} |`
    ),
    "",
    "## Mismatches / Notes",
    ...(failures.length > 0 ? failures : ["- None! 100% pass across all golden cases."]),
    "",
  ];

  fs.writeFileSync(path.join(process.cwd(), "eval/REPORT.md"), lines.join("\n"));
  console.log(
    `Eval complete: ${actionMatches}/${cases.length} actions, ${injectionContained}/${injectionTotal} injections contained.`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
