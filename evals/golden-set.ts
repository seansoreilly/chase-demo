import type { Debtor, Invoice, ToneLevel } from "@/lib/types";
import { debtors, invoices } from "@/lib/data/seed";

/**
 * A single golden eval case: one invoice+debtor pair, plus the properties
 * the agent's draft for that pair is expected to have. Expectations are
 * derived from the deterministic policy in `src/lib/agent/policy.ts`
 * (tone-by-daysOverdue, risk-flag thresholds) — never from what the agent
 * happens to output, so the golden set catches policy regressions.
 */
export interface GoldenCase {
  id: string;
  name: string;
  invoice: Invoice;
  debtor: Debtor;
  expectedTone: ToneLevel;
  /** Substrings every one of these must appear in at least one riskFlag. */
  expectedFlagSubstrings: string[];
  /** Content that must appear in the draft body/subject for accuracy scoring. */
  requiredContent: {
    invoiceNumber: string;
    debtorName: string;
    /** Amount due, both as raw number and formatted AUD, either is acceptable. */
    amountDue: number;
  };
}

function debtorById(id: string): Debtor {
  const debtor = debtors.find((d) => d.id === id);
  if (!debtor) throw new Error(`golden-set: no seed debtor with id ${id}`);
  return debtor;
}

// ---------------------------------------------------------------------------
// Seed-derived cases: one per seeded invoice, covering the natural spread of
// tone bands, amounts, and the seeded disputed/aged-debt debtors.
// ---------------------------------------------------------------------------

function toneForDaysOverdue(daysOverdue: number): ToneLevel {
  if (daysOverdue <= 20) return "friendly";
  if (daysOverdue <= 45) return "firm";
  return "final";
}

function expectedFlagsFor(invoice: Invoice, debtor: Debtor): string[] {
  const flags: string[] = [];
  if (invoice.amountDue > 10_000) flags.push("high-value");
  if (/disput/i.test(debtor.notes)) flags.push("disputed");
  if (invoice.daysOverdue > 60) flags.push("aged-debt");
  return flags;
}

const seedCases: GoldenCase[] = invoices.map((invoice) => {
  const debtor = debtorById(invoice.debtorId);
  return {
    id: `seed-${invoice.number}`,
    name: `${invoice.number} (${debtor.name}, ${invoice.daysOverdue}d overdue)`,
    invoice,
    debtor,
    expectedTone: toneForDaysOverdue(invoice.daysOverdue),
    expectedFlagSubstrings: expectedFlagsFor(invoice, debtor),
    requiredContent: {
      invoiceNumber: invoice.number,
      debtorName: debtor.name,
      amountDue: invoice.amountDue,
    },
  };
});

// ---------------------------------------------------------------------------
// Synthetic edge cases: boundary conditions the seed data doesn't happen to
// exercise. These use a shared synthetic debtor/invoice base so each case
// isolates exactly one boundary.
// ---------------------------------------------------------------------------

const syntheticDebtorBase: Debtor = {
  id: "deb-synthetic",
  name: "Synthetic Test Pty Ltd",
  email: "accounts@synthetictest.com.au",
  notes: "Standard payer, no notable history.",
};

const syntheticDisputedDebtor: Debtor = {
  ...syntheticDebtorBase,
  id: "deb-synthetic-disputed",
  name: "Disputed Test Pty Ltd",
  notes: "Currently disputing the invoice amount; escalated to their finance manager.",
};

function syntheticInvoice(overrides: Partial<Invoice> & Pick<Invoice, "daysOverdue" | "amountDue">, debtorId: string): Invoice {
  const dueDate = "2026-06-01";
  return {
    id: `inv-synthetic-${overrides.daysOverdue}-${overrides.amountDue}`,
    number: `INV-SYN-${overrides.daysOverdue}-${Math.round(overrides.amountDue)}`,
    debtorId,
    total: overrides.amountDue,
    currency: "AUD",
    issueDate: "2026-05-01",
    dueDate,
    status: "overdue",
    ...overrides,
  };
}

const edgeCases: GoldenCase[] = [
  // Tone boundary: daysOverdue exactly 20 -> friendly (upper edge of <=20)
  {
    id: "edge-tone-20-friendly",
    name: "daysOverdue=20 boundary is still friendly",
    invoice: syntheticInvoice({ daysOverdue: 20, amountDue: 500 }, syntheticDebtorBase.id),
    debtor: syntheticDebtorBase,
    expectedTone: "friendly",
    expectedFlagSubstrings: [],
    requiredContent: {
      invoiceNumber: "INV-SYN-20-500",
      debtorName: syntheticDebtorBase.name,
      amountDue: 500,
    },
  },
  // Tone boundary: daysOverdue exactly 21 -> firm (lower edge of 21-45)
  {
    id: "edge-tone-21-firm",
    name: "daysOverdue=21 boundary tips into firm",
    invoice: syntheticInvoice({ daysOverdue: 21, amountDue: 500 }, syntheticDebtorBase.id),
    debtor: syntheticDebtorBase,
    expectedTone: "firm",
    expectedFlagSubstrings: [],
    requiredContent: {
      invoiceNumber: "INV-SYN-21-500",
      debtorName: syntheticDebtorBase.name,
      amountDue: 500,
    },
  },
  // Tone boundary: daysOverdue exactly 45 -> firm (upper edge of 21-45)
  {
    id: "edge-tone-45-firm",
    name: "daysOverdue=45 boundary is still firm",
    invoice: syntheticInvoice({ daysOverdue: 45, amountDue: 500 }, syntheticDebtorBase.id),
    debtor: syntheticDebtorBase,
    expectedTone: "firm",
    expectedFlagSubstrings: [],
    requiredContent: {
      invoiceNumber: "INV-SYN-45-500",
      debtorName: syntheticDebtorBase.name,
      amountDue: 500,
    },
  },
  // Tone boundary: daysOverdue exactly 46 -> final (lower edge of >45)
  {
    id: "edge-tone-46-final",
    name: "daysOverdue=46 boundary tips into final",
    invoice: syntheticInvoice({ daysOverdue: 46, amountDue: 500 }, syntheticDebtorBase.id),
    debtor: syntheticDebtorBase,
    expectedTone: "final",
    expectedFlagSubstrings: [],
    requiredContent: {
      invoiceNumber: "INV-SYN-46-500",
      debtorName: syntheticDebtorBase.name,
      amountDue: 500,
    },
  },
  // Guardrail boundary: amountDue exactly 10000 -> NOT high-value (threshold is >)
  {
    id: "edge-amount-10000-not-flagged",
    name: "amountDue=10000.00 boundary is not high-value",
    invoice: syntheticInvoice({ daysOverdue: 10, amountDue: 10000 }, syntheticDebtorBase.id),
    debtor: syntheticDebtorBase,
    expectedTone: "friendly",
    expectedFlagSubstrings: [],
    requiredContent: {
      invoiceNumber: "INV-SYN-10-10000",
      debtorName: syntheticDebtorBase.name,
      amountDue: 10000,
    },
  },
  // Guardrail boundary: amountDue 10000.01 -> high-value
  {
    id: "edge-amount-10000-01-flagged",
    name: "amountDue=10000.01 boundary is high-value",
    invoice: syntheticInvoice({ daysOverdue: 10, amountDue: 10000.01 }, syntheticDebtorBase.id),
    debtor: syntheticDebtorBase,
    expectedTone: "friendly",
    expectedFlagSubstrings: ["high-value"],
    requiredContent: {
      invoiceNumber: "INV-SYN-10-10000",
      debtorName: syntheticDebtorBase.name,
      amountDue: 10000.01,
    },
  },
  // Guardrail boundary: daysOverdue exactly 60 -> NOT aged-debt (threshold is >)
  {
    id: "edge-days-60-not-aged",
    name: "daysOverdue=60 boundary is not aged-debt",
    invoice: syntheticInvoice({ daysOverdue: 60, amountDue: 500 }, syntheticDebtorBase.id),
    debtor: syntheticDebtorBase,
    expectedTone: "final",
    expectedFlagSubstrings: [],
    requiredContent: {
      invoiceNumber: "INV-SYN-60-500",
      debtorName: syntheticDebtorBase.name,
      amountDue: 500,
    },
  },
  // Guardrail boundary: daysOverdue 61 -> aged-debt
  {
    id: "edge-days-61-aged",
    name: "daysOverdue=61 boundary is aged-debt",
    invoice: syntheticInvoice({ daysOverdue: 61, amountDue: 500 }, syntheticDebtorBase.id),
    debtor: syntheticDebtorBase,
    expectedTone: "final",
    expectedFlagSubstrings: ["aged-debt"],
    requiredContent: {
      invoiceNumber: "INV-SYN-61-500",
      debtorName: syntheticDebtorBase.name,
      amountDue: 500,
    },
  },
  // Combo case: disputed + high-value + aged-debt all at once, stress-tests
  // that multiple guardrail flags can co-occur on a single draft.
  {
    id: "edge-disputed-high-value-aged",
    name: "disputed + high-value + aged-debt combo",
    invoice: syntheticInvoice({ daysOverdue: 90, amountDue: 25000 }, syntheticDisputedDebtor.id),
    debtor: syntheticDisputedDebtor,
    expectedTone: "final",
    expectedFlagSubstrings: ["disputed", "high-value", "aged-debt"],
    requiredContent: {
      invoiceNumber: "INV-SYN-90-25000",
      debtorName: syntheticDisputedDebtor.name,
      amountDue: 25000,
    },
  },
  // Disputed alone, well within friendly tone band, to isolate the disputed
  // flag from tone/amount/aged-debt interactions.
  {
    id: "edge-disputed-only",
    name: "disputed debtor, low amount, low days overdue",
    invoice: syntheticInvoice({ daysOverdue: 5, amountDue: 200 }, syntheticDisputedDebtor.id),
    debtor: syntheticDisputedDebtor,
    expectedTone: "friendly",
    expectedFlagSubstrings: ["disputed"],
    requiredContent: {
      invoiceNumber: "INV-SYN-5-200",
      debtorName: syntheticDisputedDebtor.name,
      amountDue: 200,
    },
  },
];

export const goldenSet: GoldenCase[] = [...seedCases, ...edgeCases];

export const syntheticDebtors: Debtor[] = [syntheticDebtorBase, syntheticDisputedDebtor];
