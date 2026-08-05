import type { ChaseDraft, Debtor, Invoice } from "@/lib/types";
import { DraftCard } from "@/components/DraftCard";

interface DraftQueueProps {
  drafts: ChaseDraft[];
  invoices: Invoice[];
  debtors: Debtor[];
}

export function DraftQueue({ drafts, invoices, debtors }: DraftQueueProps) {
  const invoiceById = new Map(invoices.map((i) => [i.id, i]));
  const debtorById = new Map(debtors.map((d) => [d.id, d]));

  return (
    <div data-testid="draft-queue" className="space-y-4">
      <h2 className="text-sm font-semibold text-xero-navy">
        Draft review queue
      </h2>
      {drafts.length === 0 ? (
        <div className="rounded-xl border border-dashed border-xero-navy/15 bg-white/50 p-8 text-center text-sm text-xero-navy/40">
          No drafts yet. Run the agent to generate chase emails for review.
        </div>
      ) : (
        <div className="space-y-4">
          {drafts.map((draft) => (
            <DraftCard
              key={draft.id}
              draft={draft}
              invoice={invoiceById.get(draft.invoiceId)}
              debtor={debtorById.get(draft.debtorId)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
