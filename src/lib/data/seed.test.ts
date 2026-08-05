import { describe, expect, it } from "vitest";
import { debtors, invoices } from "@/lib/data/seed";

describe("seed data", () => {
  it("has 8 debtors", () => {
    expect(debtors).toHaveLength(8);
  });

  it("has 12 overdue invoices", () => {
    expect(invoices).toHaveLength(12);
    expect(invoices.every((invoice) => invoice.status === "overdue")).toBe(true);
  });

  it("includes at least one invoice over the $10,000 guardrail threshold", () => {
    expect(invoices.some((invoice) => invoice.amountDue > 10_000)).toBe(true);
  });

  it("ties the disputed-invoice debtor to at least one invoice", () => {
    const disputedDebtor = debtors.find((debtor) =>
      debtor.notes.toLowerCase().includes("disputed"),
    );
    expect(disputedDebtor).toBeDefined();
    expect(
      invoices.some((invoice) => invoice.debtorId === disputedDebtor?.id),
    ).toBe(true);
  });

  it("references only existing debtors", () => {
    const debtorIds = new Set(debtors.map((debtor) => debtor.id));
    expect(invoices.every((invoice) => debtorIds.has(invoice.debtorId))).toBe(
      true,
    );
  });
});
