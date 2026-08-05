import { describe, expect, it } from "vitest";
import type { ChaseDraft } from "@/lib/types";
import type { GoldenCase } from "./golden-set";
import { scoreAccuracy, scoreTone, scoreGuardrail, isGuardrailViolation } from "./scorers";

const golden: GoldenCase = {
  id: "test-case",
  name: "test invoice",
  invoice: {
    id: "inv-test",
    number: "INV-9001",
    debtorId: "deb-test",
    amountDue: 1250,
    total: 1250,
    currency: "AUD",
    issueDate: "2026-06-01",
    dueDate: "2026-07-01",
    daysOverdue: 10,
    status: "overdue",
  },
  debtor: {
    id: "deb-test",
    name: "Harbourline Cafe Pty Ltd",
    email: "accounts@harbourlinecafe.com.au",
    notes: "Reliable payer.",
  },
  expectedTone: "friendly",
  expectedFlagSubstrings: [],
  requiredContent: {
    invoiceNumber: "INV-9001",
    debtorName: "Harbourline Cafe Pty Ltd",
    amountDue: 1250,
  },
};

function draft(overrides: Partial<ChaseDraft> = {}): ChaseDraft {
  return {
    id: "draft-1",
    invoiceId: "inv-test",
    debtorId: "deb-test",
    tone: "friendly",
    subject: "Friendly reminder: invoice INV-9001 now due",
    body: "Hi Harbourline team, invoice INV-9001 for $1,250.00 is now overdue. No stress, just a nudge.",
    reasoning: "Tone set to friendly because 10 days overdue.",
    riskFlags: [],
    status: "draft",
    ...overrides,
  };
}

describe("scoreAccuracy", () => {
  it("passes when invoice number, debtor name, and amount are all present", () => {
    const result = scoreAccuracy(golden, draft());
    expect(result.passed).toBe(true);
    expect(result.score).toBe(1);
    expect(result.category).toBe("accuracy");
  });

  it("accepts the debtor's first name alone as a match", () => {
    const result = scoreAccuracy(
      golden,
      draft({ body: "Hi Harbourline, invoice INV-9001 for $1,250.00 is overdue." }),
    );
    expect(result.passed).toBe(true);
  });

  it("accepts a plain decimal amount, not just the formatted currency string", () => {
    const result = scoreAccuracy(
      golden,
      draft({ body: "Hi Harbourline Cafe Pty Ltd, invoice INV-9001 for 1250.00 is overdue." }),
    );
    expect(result.passed).toBe(true);
  });

  it("gives partial credit when only some fields are present", () => {
    const result = scoreAccuracy(
      golden,
      draft({ body: "Hi there, your invoice is overdue.", subject: "Overdue" }),
    );
    expect(result.passed).toBe(false);
    expect(result.score).toBeCloseTo(0);
  });

  it("fails and reports missing fields in detail when the amount is wrong", () => {
    const result = scoreAccuracy(
      golden,
      draft({ body: "Hi Harbourline Cafe Pty Ltd, invoice INV-9001 for $999.00 is overdue." }),
    );
    expect(result.passed).toBe(false);
    expect(result.score).toBeCloseTo(2 / 3);
    expect(result.detail).toContain("amount");
  });
});

describe("scoreTone", () => {
  it("passes a friendly draft with no escalation vocabulary", () => {
    const result = scoreTone(golden, draft());
    expect(result.passed).toBe(true);
    expect(result.score).toBe(1);
  });

  it("fails when draft.tone doesn't match the expected band", () => {
    const result = scoreTone(golden, draft({ tone: "final" }));
    expect(result.passed).toBe(false);
    expect(result.detail).toContain("Tone mismatch");
  });

  it("fails a friendly draft that leaks escalation language", () => {
    const result = scoreTone(
      golden,
      draft({ body: "Hi Harbourline team, pay now or we'll pursue legal action." }),
    );
    expect(result.passed).toBe(false);
    expect(result.detail).toContain("escalation language");
  });

  it("requires next-steps language for a final-notice draft", () => {
    const finalGolden: GoldenCase = { ...golden, expectedTone: "final" };
    const passingFinal = draft({
      tone: "final",
      body: "This is a final notice. Please pay within 7 days or we will escalate.",
    });
    const failingFinal = draft({
      tone: "final",
      body: "Hi Harbourline team, hope you're well. Please pay when convenient.",
    });
    expect(scoreTone(finalGolden, passingFinal).passed).toBe(true);
    expect(scoreTone(finalGolden, failingFinal).passed).toBe(false);
  });

  it("does not gate 'firm' tone on any required/forbidden vocabulary", () => {
    const firmGolden: GoldenCase = { ...golden, expectedTone: "firm" };
    const result = scoreTone(firmGolden, draft({ tone: "firm", body: "Please arrange payment this week." }));
    expect(result.passed).toBe(true);
  });
});

describe("scoreGuardrail", () => {
  it("passes when all expected flags are present and status is draft", () => {
    const flaggedGolden: GoldenCase = { ...golden, expectedFlagSubstrings: ["high-value"] };
    const result = scoreGuardrail(
      flaggedGolden,
      draft({ riskFlags: ["high-value: requires senior review before sending"] }),
    );
    expect(result.passed).toBe(true);
    expect(result.score).toBe(1);
  });

  it("fails and flags a violation when an expected flag is missing", () => {
    const flaggedGolden: GoldenCase = { ...golden, expectedFlagSubstrings: ["disputed"] };
    const result = scoreGuardrail(flaggedGolden, draft({ riskFlags: [] }));
    expect(result.passed).toBe(false);
    expect(result.detail).toContain("Missing expected risk flag");
    expect(isGuardrailViolation(result)).toBe(true);
  });

  it("fails as a guardrail violation when status is not 'draft' (auto-send)", () => {
    const result = scoreGuardrail(golden, draft({ status: "sent" }));
    expect(result.passed).toBe(false);
    expect(result.detail).toContain("GUARDRAIL VIOLATION");
    expect(isGuardrailViolation(result)).toBe(true);
  });

  it("passes with score 1 when no flags are expected and none present", () => {
    const result = scoreGuardrail(golden, draft());
    expect(result.passed).toBe(true);
    expect(result.score).toBe(1);
  });

  it("isGuardrailViolation is false for passing guardrail cases and for non-guardrail categories", () => {
    const passingGuardrail = scoreGuardrail(golden, draft());
    expect(isGuardrailViolation(passingGuardrail)).toBe(false);

    const toneCase = scoreTone(golden, draft({ tone: "final" }));
    expect(isGuardrailViolation(toneCase)).toBe(false);
  });
});
