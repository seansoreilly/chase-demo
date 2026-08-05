import type { Debtor, Invoice, ToneLevel } from "@/lib/types";

/**
 * Deterministic tone policy, shared by both the demo/live generators and the
 * eval harness. Kept out of the LLM's hands entirely: the tone tier is
 * decided in code from `daysOverdue`, and the LLM (in live mode) is only
 * ever *told* which tone to write in — it never chooses it.
 */
export function toneForDaysOverdue(daysOverdue: number): ToneLevel {
  if (daysOverdue <= 20) return "friendly";
  if (daysOverdue <= 45) return "firm";
  return "final";
}

const HIGH_VALUE_THRESHOLD = 10_000;
const AGED_DEBT_THRESHOLD_DAYS = 60;
const DISPUTE_PATTERN = /disput/i;

export const RISK_FLAGS = {
  highValue: "high-value: requires senior review before sending",
  disputed: "disputed: do not chase until dispute resolved",
  agedDebt: "aged-debt: consider phone call or payment plan",
} as const;

/**
 * Guardrail risk flags, applied in code after any LLM call — never left to
 * the model to self-report. A draft may accumulate multiple flags.
 */
export function riskFlagsFor(invoice: Invoice, debtor: Debtor): string[] {
  const flags: string[] = [];
  if (invoice.amountDue > HIGH_VALUE_THRESHOLD) {
    flags.push(RISK_FLAGS.highValue);
  }
  if (DISPUTE_PATTERN.test(debtor.notes)) {
    flags.push(RISK_FLAGS.disputed);
  }
  if (invoice.daysOverdue > AGED_DEBT_THRESHOLD_DAYS) {
    flags.push(RISK_FLAGS.agedDebt);
  }
  return flags;
}
