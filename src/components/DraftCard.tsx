"use client";

import { useState } from "react";
import type { ChaseDraft, Debtor, Invoice } from "@/lib/types";
import { useChaseStore } from "@/lib/store";

const TONE_STYLES: Record<ChaseDraft["tone"], string> = {
  friendly: "bg-emerald-100 text-emerald-700",
  firm: "bg-amber-100 text-amber-700",
  final: "bg-red-100 text-red-700",
};

const STATUS_STYLES: Record<ChaseDraft["status"], string> = {
  draft: "bg-xero-blue-tint text-xero-navy",
  approved: "bg-emerald-100 text-emerald-700",
  edited: "bg-xero-blue-tint text-xero-blue",
  rejected: "bg-red-100 text-red-700",
  sent: "bg-xero-navy text-white",
};

interface DraftCardProps {
  draft: ChaseDraft;
  invoice: Invoice | undefined;
  debtor: Debtor | undefined;
}

export function DraftCard({ draft, invoice, debtor }: DraftCardProps) {
  const approveDraft = useChaseStore((s) => s.approveDraft);
  const rejectDraft = useChaseStore((s) => s.rejectDraft);
  const editDraft = useChaseStore((s) => s.editDraft);
  const simulateSend = useChaseStore((s) => s.simulateSend);

  const [body, setBody] = useState(draft.body);
  const [reasoningOpen, setReasoningOpen] = useState(false);
  const [riskAcknowledged, setRiskAcknowledged] = useState(false);

  const hasRiskFlags = draft.riskFlags.length > 0;
  const canApprove =
    draft.status === "draft" && (!hasRiskFlags || riskAcknowledged);
  const canReject = draft.status === "draft" || draft.status === "edited";
  const canSend = draft.status === "approved" || draft.status === "edited";
  const isFinal = draft.status === "rejected" || draft.status === "sent";

  function handleBodyBlur() {
    if (body !== draft.body) {
      editDraft(draft.id, body);
    }
  }

  return (
    <div
      data-testid={`draft-card-${draft.id}`}
      className="rounded-xl border border-xero-navy/10 bg-white p-5 shadow-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-semibold text-xero-navy">
            {debtor?.name ?? "Unknown debtor"}
          </p>
          <p className="text-xs text-xero-navy/50">
            {invoice?.number ?? draft.invoiceId}
            {invoice &&
              ` · ${new Intl.NumberFormat("en-AU", {
                style: "currency",
                currency: "AUD",
              }).format(invoice.amountDue)} · ${invoice.daysOverdue} days overdue`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${TONE_STYLES[draft.tone]}`}
          >
            {draft.tone}
          </span>
          <span
            data-testid={`draft-status-${draft.id}`}
            className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${STATUS_STYLES[draft.status]}`}
          >
            {draft.status}
          </span>
        </div>
      </div>

      {hasRiskFlags && (
        <div
          data-testid={`risk-flags-${draft.id}`}
          className="mt-3 flex flex-wrap gap-2"
        >
          {draft.riskFlags.map((flag) => (
            <span
              key={flag}
              className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700 ring-1 ring-inset ring-red-200"
            >
              ⚠ {flag}
            </span>
          ))}
        </div>
      )}

      <button
        type="button"
        onClick={() => setReasoningOpen((v) => !v)}
        className="mt-3 text-xs font-medium text-xero-blue hover:underline"
        aria-expanded={reasoningOpen}
      >
        {reasoningOpen ? "Hide agent reasoning" : "Show agent reasoning"}
      </button>
      {reasoningOpen && (
        <p className="mt-2 rounded-lg bg-xero-blue-tint p-3 text-xs text-xero-navy/70">
          {draft.reasoning}
        </p>
      )}

      <div className="mt-4 space-y-2">
        <p className="text-sm font-medium text-xero-navy">{draft.subject}</p>
        <textarea
          data-testid={`draft-body-${draft.id}`}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          onBlur={handleBodyBlur}
          disabled={isFinal}
          rows={5}
          className="w-full resize-y rounded-lg border border-xero-navy/10 bg-white p-3 text-sm text-xero-navy/80 focus:border-xero-blue focus:outline-none focus:ring-1 focus:ring-xero-blue disabled:bg-xero-blue-tint/40 disabled:text-xero-navy/50"
        />
      </div>

      {hasRiskFlags && draft.status === "draft" && (
        <label className="mt-3 flex items-start gap-2 text-xs text-xero-navy/70">
          <input
            type="checkbox"
            data-testid={`risk-ack-${draft.id}`}
            checked={riskAcknowledged}
            onChange={(e) => setRiskAcknowledged(e.target.checked)}
            className="mt-0.5"
          />
          Acknowledge risk flags before approving this draft.
        </label>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          data-testid={`approve-${draft.id}`}
          onClick={() => approveDraft(draft.id)}
          disabled={!canApprove}
          className="rounded-lg bg-xero-blue px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Approve
        </button>
        <button
          type="button"
          data-testid={`reject-${draft.id}`}
          onClick={() => rejectDraft(draft.id)}
          disabled={!canReject}
          className="rounded-lg border border-red-200 px-4 py-2 text-xs font-semibold text-red-700 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Reject
        </button>
        <button
          type="button"
          data-testid={`send-${draft.id}`}
          onClick={() => simulateSend(draft.id)}
          disabled={!canSend}
          className="rounded-lg border border-xero-navy/20 px-4 py-2 text-xs font-semibold text-xero-navy transition-colors hover:bg-xero-blue-tint disabled:cursor-not-allowed disabled:opacity-40"
        >
          Send
        </button>
        {draft.status === "sent" && (
          <span className="text-xs italic text-xero-navy/40">
            Simulated — no email is sent.
          </span>
        )}
      </div>
    </div>
  );
}
