import type { Debtor, Invoice } from "@/lib/types";
import type { DataProvider } from "@/lib/data/provider";

/**
 * Fixed "today" the entire demo is anchored to, so due dates, issue dates
 * and daysOverdue stay consistent no matter when the demo is actually run.
 */
export const DEMO_TODAY = "2026-08-05";

function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export const debtors: Debtor[] = [
  {
    id: "deb-1",
    name: "Harbourline Cafe Pty Ltd",
    email: "accounts@harbourlinecafe.com.au",
    phone: "+61 2 9555 0142",
    notes: "Reliable payer, always settles after a single friendly reminder.",
  },
  {
    id: "deb-2",
    name: "Bendigo Timber & Hardware",
    email: "ap@bendigotimber.com.au",
    phone: "+61 3 5443 0198",
    notes: "Slow but steady. Tends to pay in the week after the due date without prompting.",
  },
  {
    id: "deb-3",
    name: "Sunstone Landscaping",
    email: "billing@sunstonelandscaping.com.au",
    notes: "Disputed the last invoice over a scope disagreement; wants a call before paying again.",
  },
  {
    id: "deb-4",
    name: "Yarra Valley Wellness Studio",
    email: "finance@yarravalleywellness.com.au",
    phone: "+61 3 9822 0067",
    notes: "Chronic late payer, has gone past 60 days overdue twice in the last year.",
  },
  {
    id: "deb-5",
    name: "Kingston Freight Solutions",
    email: "accounts.payable@kingstonfreight.com.au",
    phone: "+61 8 8221 0456",
    notes: "New customer, first invoice cycle — no payment history yet.",
  },
  {
    id: "deb-6",
    name: "Redgum Digital Marketing",
    email: "hello@redgumdigital.com.au",
    notes: "Small agency, cash-flow constrained; has asked for payment plans before.",
  },
  {
    id: "deb-7",
    name: "Coastal Fitout & Joinery",
    email: "office@coastalfitout.com.au",
    phone: "+61 7 3221 0389",
    notes: "Large, well-resourced client; overdue invoices are almost always an admin oversight.",
  },
  {
    id: "deb-8",
    name: "Blue Mountains Boutique Hotel",
    email: "accounts@bluemountainsboutique.com.au",
    phone: "+61 2 4782 0234",
    notes: "Seasonal cash flow — tighter in winter, pays promptly over summer.",
  },
];

interface SeedInvoiceSpec {
  number: string;
  debtorId: string;
  amountDue: number;
  total: number;
  daysOverdue: number;
}

const invoiceSpecs: SeedInvoiceSpec[] = [
  { number: "INV-1042", debtorId: "deb-1", amountDue: 1250.0, total: 1250.0, daysOverdue: 5 },
  { number: "INV-1043", debtorId: "deb-2", amountDue: 3400.5, total: 3400.5, daysOverdue: 12 },
  { number: "INV-1044", debtorId: "deb-3", amountDue: 6800.0, total: 6800.0, daysOverdue: 18 },
  { number: "INV-1045", debtorId: "deb-4", amountDue: 18500.0, total: 18500.0, daysOverdue: 75 },
  { number: "INV-1046", debtorId: "deb-5", amountDue: 350.0, total: 350.0, daysOverdue: 9 },
  { number: "INV-1047", debtorId: "deb-6", amountDue: 2100.75, total: 2100.75, daysOverdue: 30 },
  { number: "INV-1048", debtorId: "deb-7", amountDue: 12750.0, total: 12750.0, daysOverdue: 45 },
  { number: "INV-1049", debtorId: "deb-8", amountDue: 4300.0, total: 4300.0, daysOverdue: 7 },
  { number: "INV-1050", debtorId: "deb-1", amountDue: 890.0, total: 890.0, daysOverdue: 60 },
  { number: "INV-1051", debtorId: "deb-3", amountDue: 1575.25, total: 1575.25, daysOverdue: 22 },
  { number: "INV-1052", debtorId: "deb-6", amountDue: 5200.0, total: 5200.0, daysOverdue: 14 },
  { number: "INV-1053", debtorId: "deb-4", amountDue: 9600.0, total: 9600.0, daysOverdue: 50 },
];

export const invoices: Invoice[] = invoiceSpecs.map((spec, index) => {
  const dueDate = addDays(DEMO_TODAY, -spec.daysOverdue);
  const issueDate = addDays(dueDate, -30);
  return {
    id: `inv-${index + 1}`,
    number: spec.number,
    debtorId: spec.debtorId,
    amountDue: spec.amountDue,
    total: spec.total,
    currency: "AUD",
    issueDate,
    dueDate,
    daysOverdue: spec.daysOverdue,
    status: "overdue",
  };
});

/** Synchronous convenience accessor for both seeded arrays at once. */
export function getSeedData(): { debtors: Debtor[]; invoices: Invoice[] } {
  return { debtors, invoices };
}

export class SeededDataProvider implements DataProvider {
  async getDebtors(): Promise<Debtor[]> {
    return debtors;
  }

  async getOverdueInvoices(): Promise<Invoice[]> {
    return invoices;
  }
}
