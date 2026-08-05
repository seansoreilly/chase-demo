import type { Debtor, Invoice } from "@/lib/types";

function formatAud(amount: number): string {
  return new Intl.NumberFormat("en-AU", {
    style: "currency",
    currency: "AUD",
  }).format(amount);
}

function severityClasses(daysOverdue: number): string {
  if (daysOverdue >= 60) return "bg-red-100 text-red-700";
  if (daysOverdue >= 30) return "bg-amber-100 text-amber-700";
  return "bg-xero-blue-tint text-xero-navy";
}

interface InvoiceTableProps {
  invoices: Invoice[];
  debtors: Debtor[];
  flaggedInvoiceIds: Set<string>;
}

export function InvoiceTable({
  invoices,
  debtors,
  flaggedInvoiceIds,
}: InvoiceTableProps) {
  const debtorById = new Map(debtors.map((d) => [d.id, d]));
  const sorted = [...invoices].sort((a, b) => b.daysOverdue - a.daysOverdue);

  return (
    <div
      data-testid="invoice-table"
      className="overflow-x-auto rounded-xl border border-xero-navy/10 bg-white shadow-sm"
    >
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead>
          <tr className="border-b border-xero-navy/10 text-xs uppercase tracking-wide text-xero-navy/50">
            <th className="px-4 py-3 font-medium">Debtor</th>
            <th className="px-4 py-3 font-medium">Invoice</th>
            <th className="px-4 py-3 font-medium">Amount due</th>
            <th className="px-4 py-3 font-medium">Days overdue</th>
            <th className="px-4 py-3 font-medium">Risk</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((invoice) => {
            const debtor = debtorById.get(invoice.debtorId);
            const isFlagged = flaggedInvoiceIds.has(invoice.id);
            return (
              <tr
                key={invoice.id}
                className="border-b border-xero-navy/5 last:border-0"
              >
                <td className="px-4 py-3">
                  <div className="font-medium text-xero-navy">
                    {debtor?.name ?? "Unknown debtor"}
                  </div>
                  {debtor?.notes && (
                    <div className="mt-0.5 text-xs text-xero-navy/50">
                      {debtor.notes}
                    </div>
                  )}
                </td>
                <td className="px-4 py-3 text-xero-navy/80">
                  {invoice.number}
                </td>
                <td className="px-4 py-3 font-medium text-xero-navy">
                  {formatAud(invoice.amountDue)}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${severityClasses(
                      invoice.daysOverdue,
                    )}`}
                  >
                    {invoice.daysOverdue} days
                  </span>
                </td>
                <td className="px-4 py-3">
                  {isFlagged ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-1 text-xs font-semibold text-red-700">
                      Flagged
                    </span>
                  ) : (
                    <span className="text-xs text-xero-navy/30">—</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
