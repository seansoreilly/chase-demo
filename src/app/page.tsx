"use client";

import { useSyncExternalStore } from "react";
import { useChaseStore } from "@/lib/store";
import { KpiRow } from "@/components/KpiRow";
import { InvoiceTable } from "@/components/InvoiceTable";
import { AgentControls } from "@/components/AgentControls";
import { DraftQueue } from "@/components/DraftQueue";
import { AuditLog } from "@/components/AuditLog";
import { EvalPanel } from "@/components/EvalPanel";

function noopSubscribe(): () => void {
  return () => {};
}

/**
 * True only after the client has hydrated. Used to gate rendering of
 * localStorage-derived store state and avoid SSR/CSR hydration mismatches.
 */
function useHasMounted(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}

export default function Home() {
  const mounted = useHasMounted();

  const debtors = useChaseStore((s) => s.debtors);
  const invoices = useChaseStore((s) => s.invoices);
  const drafts = useChaseStore((s) => s.drafts);
  const auditEvents = useChaseStore((s) => s.auditEvents);
  const reset = useChaseStore((s) => s.reset);

  const flaggedInvoiceIds = mounted
    ? new Set(
        drafts.filter((d) => d.riskFlags.length > 0).map((d) => d.invoiceId),
      )
    : new Set<string>();

  return (
    <div className="mx-auto w-full max-w-5xl flex-1 px-6 py-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-lg font-semibold text-xero-navy">
          Accounts receivable overview
        </h1>
        <button
          type="button"
          data-testid="reset-button"
          onClick={reset}
          className="text-xs font-medium text-xero-navy/40 underline-offset-2 hover:text-xero-navy/70 hover:underline"
        >
          Reset demo state
        </button>
      </div>

      <div className="space-y-6">
        <KpiRow invoices={invoices} flaggedCount={flaggedInvoiceIds.size} />

        <InvoiceTable
          invoices={invoices}
          debtors={debtors}
          flaggedInvoiceIds={flaggedInvoiceIds}
        />

        <AgentControls />

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            {mounted ? (
              <DraftQueue drafts={drafts} invoices={invoices} debtors={debtors} />
            ) : (
              <div
                data-testid="draft-queue"
                className="rounded-xl border border-dashed border-xero-navy/15 bg-white/50 p-8 text-center text-sm text-xero-navy/40"
              >
                Loading…
              </div>
            )}
          </div>
          <div className="space-y-6">
            <EvalPanel />
            <AuditLog events={mounted ? auditEvents : []} />
          </div>
        </div>
      </div>
    </div>
  );
}
