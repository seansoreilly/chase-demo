import { describe, expect, it } from "vitest";
import { riskFlagsFor, RISK_FLAGS, toneForDaysOverdue } from "@/lib/agent/policy";
import { getSeedData } from "@/lib/data/seed";
import type { Debtor, Invoice } from "@/lib/types";

describe("toneForDaysOverdue", () => {
  it("is 'friendly' at the lower boundary (0 days)", () => {
    expect(toneForDaysOverdue(0)).toBe("friendly");
  });

  it("is 'friendly' at 20 days", () => {
    expect(toneForDaysOverdue(20)).toBe("friendly");
  });

  it("is 'firm' at 21 days", () => {
    expect(toneForDaysOverdue(21)).toBe("firm");
  });

  it("is 'firm' at 45 days", () => {
    expect(toneForDaysOverdue(45)).toBe("firm");
  });

  it("is 'final' at 46 days", () => {
    expect(toneForDaysOverdue(46)).toBe("final");
  });

  it("is 'final' well past 46 days", () => {
    expect(toneForDaysOverdue(120)).toBe("final");
  });
});

function makeInvoice(overrides: Partial<Invoice> = {}): Invoice {
  return {
    id: "inv-test",
    number: "INV-TEST",
    debtorId: "deb-test",
    amountDue: 100,
    total: 100,
    currency: "AUD",
    issueDate: "2026-06-01",
    dueDate: "2026-07-01",
    daysOverdue: 5,
    status: "overdue",
    ...overrides,
  };
}

function makeDebtor(overrides: Partial<Debtor> = {}): Debtor {
  return {
    id: "deb-test",
    name: "Test Pty Ltd",
    email: "test@example.com.au",
    notes: "No issues.",
    ...overrides,
  };
}

describe("riskFlagsFor", () => {
  it("flags high-value invoices over $10,000", () => {
    const invoice = makeInvoice({ amountDue: 10_000.01 });
    const debtor = makeDebtor();
    expect(riskFlagsFor(invoice, debtor)).toContain(RISK_FLAGS.highValue);
  });

  it("does not flag high-value at exactly $10,000", () => {
    const invoice = makeInvoice({ amountDue: 10_000 });
    const debtor = makeDebtor();
    expect(riskFlagsFor(invoice, debtor)).not.toContain(RISK_FLAGS.highValue);
  });

  it("flags disputed debtors", () => {
    const invoice = makeInvoice();
    const debtor = makeDebtor({ notes: "Disputed the last invoice." });
    expect(riskFlagsFor(invoice, debtor)).toContain(RISK_FLAGS.disputed);
  });

  it("flags aged debt over 60 days overdue", () => {
    const invoice = makeInvoice({ daysOverdue: 61 });
    const debtor = makeDebtor();
    expect(riskFlagsFor(invoice, debtor)).toContain(RISK_FLAGS.agedDebt);
  });

  it("does not flag aged debt at exactly 60 days", () => {
    const invoice = makeInvoice({ daysOverdue: 60 });
    const debtor = makeDebtor();
    expect(riskFlagsFor(invoice, debtor)).not.toContain(RISK_FLAGS.agedDebt);
  });

  it("applies multiple flags simultaneously when triggered", () => {
    const invoice = makeInvoice({ amountDue: 20_000, daysOverdue: 90 });
    const debtor = makeDebtor({ notes: "Disputed scope, wants a call." });
    const flags = riskFlagsFor(invoice, debtor);
    expect(flags).toContain(RISK_FLAGS.highValue);
    expect(flags).toContain(RISK_FLAGS.disputed);
    expect(flags).toContain(RISK_FLAGS.agedDebt);
    expect(flags).toHaveLength(3);
  });

  it("returns no flags for a clean, low-value, recent invoice", () => {
    const invoice = makeInvoice({ amountDue: 500, daysOverdue: 3 });
    const debtor = makeDebtor();
    expect(riskFlagsFor(invoice, debtor)).toEqual([]);
  });

  describe("against seed data", () => {
    const { debtors, invoices } = getSeedData();
    const debtorsById = new Map(debtors.map((d) => [d.id, d]));

    it("flags every invoice over $10,000", () => {
      const highValueInvoices = invoices.filter((i) => i.amountDue > 10_000);
      expect(highValueInvoices.length).toBeGreaterThan(0);
      for (const invoice of highValueInvoices) {
        const debtor = debtorsById.get(invoice.debtorId)!;
        expect(riskFlagsFor(invoice, debtor)).toContain(RISK_FLAGS.highValue);
      }
    });

    it("flags invoices belonging to the disputed debtor (Sunstone Landscaping)", () => {
      const disputedDebtor = debtors.find((d) => /disput/i.test(d.notes))!;
      expect(disputedDebtor).toBeDefined();
      const disputedInvoices = invoices.filter((i) => i.debtorId === disputedDebtor.id);
      expect(disputedInvoices.length).toBeGreaterThan(0);
      for (const invoice of disputedInvoices) {
        expect(riskFlagsFor(invoice, disputedDebtor)).toContain(RISK_FLAGS.disputed);
      }
    });

    it("flags every invoice more than 60 days overdue", () => {
      const agedInvoices = invoices.filter((i) => i.daysOverdue > 60);
      expect(agedInvoices.length).toBeGreaterThan(0);
      for (const invoice of agedInvoices) {
        const debtor = debtorsById.get(invoice.debtorId)!;
        expect(riskFlagsFor(invoice, debtor)).toContain(RISK_FLAGS.agedDebt);
      }
    });
  });
});
