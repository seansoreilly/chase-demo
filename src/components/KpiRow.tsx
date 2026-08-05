import type { Invoice } from "@/lib/types";

function formatAud(amount: number): string {
  return new Intl.NumberFormat("en-AU", {
    style: "currency",
    currency: "AUD",
    maximumFractionDigits: 0,
  }).format(amount);
}

interface KpiRowProps {
  invoices: Invoice[];
  flaggedCount: number;
}

function KpiCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-xero-navy/10 bg-white p-4 shadow-sm">
      <p className="text-xs font-medium uppercase tracking-wide text-xero-navy/50">
        {label}
      </p>
      <p className="mt-1 text-2xl font-semibold text-xero-navy">{value}</p>
    </div>
  );
}

export function KpiRow({ invoices, flaggedCount }: KpiRowProps) {
  const totalOverdue = invoices.reduce((sum, inv) => sum + inv.amountDue, 0);
  const oldest = invoices.reduce(
    (max, inv) => Math.max(max, inv.daysOverdue),
    0,
  );

  return (
    <div
      data-testid="kpi-row"
      className="grid grid-cols-2 gap-4 sm:grid-cols-4"
    >
      <KpiCard label="Total overdue" value={formatAud(totalOverdue)} />
      <KpiCard label="Overdue invoices" value={String(invoices.length)} />
      <KpiCard label="Oldest overdue" value={`${oldest} days`} />
      <KpiCard label="Flagged" value={String(flaggedCount)} />
    </div>
  );
}
