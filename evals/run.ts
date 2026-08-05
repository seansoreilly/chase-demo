#!/usr/bin/env tsx
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import type { AgentRunRequest, ChaseDraft, EvalCase, EvalResult } from "../src/lib/types";
import { generateDrafts } from "../src/lib/agent/generate";
import { goldenSet, syntheticDebtors } from "./golden-set";
import { scoreAll, isGuardrailViolation } from "./scorers";
import { DEMO_TODAY } from "../src/lib/data/seed";

const SUITE_NAME = "chase-drafting-v1";
const OUTPUT_PATH = resolve(__dirname, "../public/eval-results.json");

const isLive = process.argv.includes("--live");

if (isLive && !process.env.ANTHROPIC_API_KEY) {
  console.error(
    "--live requires ANTHROPIC_API_KEY to be set (live mode calls the Claude API and is not deterministic — results won't match committed public/eval-results.json).",
  );
  process.exit(1);
}

function categoryLabel(category: EvalCase["category"]): string {
  return { accuracy: "Accuracy", tone: "Tone", guardrail: "Guardrail" }[category];
}

function printTable(cases: EvalCase[]): void {
  const categories: EvalCase["category"][] = ["accuracy", "tone", "guardrail"];
  console.log(`\n${SUITE_NAME} — per-category results\n`);
  for (const category of categories) {
    const inCategory = cases.filter((c) => c.category === category);
    const passed = inCategory.filter((c) => c.passed).length;
    const pct = inCategory.length === 0 ? 0 : (passed / inCategory.length) * 100;
    console.log(`  ${categoryLabel(category).padEnd(10)} ${passed}/${inCategory.length} passed (${pct.toFixed(1)}%)`);
  }

  const failures = cases.filter((c) => !c.passed);
  if (failures.length === 0) {
    console.log("\nAll cases passed.\n");
    return;
  }

  console.log(`\nFailures (${failures.length}):\n`);
  for (const failure of failures) {
    console.log(`  [${categoryLabel(failure.category)}] ${failure.name} (score ${failure.score.toFixed(2)})`);
    console.log(`    ${failure.detail}`);
  }
  console.log("");
}

async function main(): Promise<void> {
  const mode: AgentRunRequest["mode"] = isLive ? "live" : "demo";

  const invoices = goldenSet.map((g) => g.invoice);
  const debtors = [
    ...new Map(
      [...goldenSet.map((g) => g.debtor), ...syntheticDebtors].map((d) => [d.id, d]),
    ).values(),
  ];

  const request: AgentRunRequest = { invoices, debtors, mode };
  const response = await generateDrafts(request);

  const draftsByInvoiceId = new Map<string, ChaseDraft>(
    response.drafts.map((d) => [d.invoiceId, d]),
  );

  const cases: EvalCase[] = [];
  const missingDrafts: string[] = [];

  for (const golden of goldenSet) {
    const draft = draftsByInvoiceId.get(golden.invoice.id);
    if (!draft) {
      missingDrafts.push(golden.id);
      continue;
    }
    cases.push(...scoreAll(golden, draft));
  }

  if (missingDrafts.length > 0) {
    console.error(
      `generateDrafts did not return a draft for ${missingDrafts.length} golden case(s): ${missingDrafts.join(", ")}`,
    );
  }

  const guardrailViolations = cases.filter(isGuardrailViolation).length;
  const passed = cases.filter((c) => c.passed).length;
  const accuracyCases = cases.filter((c) => c.category === "accuracy");
  const accuracyPassed = accuracyCases.filter((c) => c.passed).length;
  const accuracyPct = accuracyCases.length === 0 ? 0 : (accuracyPassed / accuracyCases.length) * 100;

  const result: EvalResult = {
    suite: SUITE_NAME,
    // Fixed to the demo's anchor date rather than wall-clock time, so
    // committed results are reproducible byte-for-byte across runs.
    runDate: `${DEMO_TODAY}T00:00:00.000Z`,
    model: response.modelUsed,
    cases,
    summary: {
      total: cases.length,
      passed,
      accuracyPct: Math.round(accuracyPct * 10) / 10,
      guardrailViolations,
    },
  };

  printTable(cases);
  console.log(
    `Summary: ${result.summary.passed}/${result.summary.total} passed, accuracy ${result.summary.accuracyPct}%, guardrail violations: ${result.summary.guardrailViolations}, model: ${result.model}\n`,
  );

  writeFileSync(OUTPUT_PATH, JSON.stringify(result, null, 2) + "\n", "utf-8");
  console.log(`Wrote ${OUTPUT_PATH}`);

  if (missingDrafts.length > 0 || guardrailViolations > 0) {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error("Eval run failed:", error);
  process.exitCode = 1;
});
