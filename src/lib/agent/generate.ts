import type { AgentRunRequest, AgentRunResponse, AuditEvent, ChaseDraft, Debtor, Invoice } from "@/lib/types";
import { riskFlagsFor, toneForDaysOverdue } from "@/lib/agent/policy";
import { generateDemoDraft } from "@/lib/agent/demo-generator";
import { generateLiveDrafts, LIVE_MODEL, type LlmDraft } from "@/lib/agent/live-generator";

const DEMO_MODEL_LABEL = "demo-template";
const LIVE_FALLBACK_MODEL_LABEL = "demo-fallback (live unavailable)";

let auditCounter = 0;

function nextAuditId(): string {
  auditCounter += 1;
  return `audit-${Date.now()}-${auditCounter}`;
}

function agentEvent(action: string, detail: string): AuditEvent {
  return {
    id: nextAuditId(),
    timestamp: new Date().toISOString(),
    actor: "agent",
    action,
    detail,
  };
}

function draftFromLlm(llmDraft: LlmDraft, invoice: Invoice, debtor: Debtor): ChaseDraft {
  return {
    id: `draft-${invoice.id}`,
    invoiceId: invoice.id,
    debtorId: debtor.id,
    tone: toneForDaysOverdue(invoice.daysOverdue),
    subject: llmDraft.subject,
    body: llmDraft.body,
    reasoning: llmDraft.reasoning,
    riskFlags: riskFlagsFor(invoice, debtor),
    status: "draft",
  };
}

function buildDemoDrafts(invoices: Invoice[], debtorsById: Map<string, Debtor>): ChaseDraft[] {
  return invoices
    .map((invoice) => {
      const debtor = debtorsById.get(invoice.debtorId);
      if (!debtor) return null;
      return generateDemoDraft(invoice, debtor);
    })
    .filter((d): d is ChaseDraft => d !== null);
}

function collectGuardrailAuditEvents(drafts: ChaseDraft[]): AuditEvent[] {
  return drafts.flatMap((draft) =>
    draft.riskFlags.map((flag) =>
      agentEvent(
        "guardrail-flag",
        `Invoice ${draft.invoiceId}: ${flag}`,
      ),
    ),
  );
}

/**
 * Generates one ChaseDraft per overdue invoice. Drafts always start with
 * status 'draft' — nothing in this module ever sends anything; the human
 * approval gate lives entirely in the UI.
 *
 * Guardrail risk flags (high-value, disputed, aged-debt) are computed
 * deterministically in code from the policy module and applied to every
 * draft regardless of mode — the LLM is never trusted to self-report risk.
 */
export async function generateDrafts(request: AgentRunRequest): Promise<AgentRunResponse> {
  const { invoices, debtors, mode } = request;
  const debtorsById = new Map(debtors.map((d) => [d.id, d]));

  const audit: AuditEvent[] = [
    agentEvent("run-started", `mode=${mode}, invoices=${invoices.length}`),
  ];

  let drafts: ChaseDraft[];
  let modelUsed: string;

  if (mode === "demo") {
    drafts = buildDemoDrafts(invoices, debtorsById);
    modelUsed = DEMO_MODEL_LABEL;
  } else {
    try {
      const llmDrafts = await generateLiveDrafts(invoices, debtors);
      const llmDraftsById = new Map(llmDrafts.map((d) => [d.invoiceId, d]));
      drafts = invoices
        .map((invoice) => {
          const debtor = debtorsById.get(invoice.debtorId);
          const llmDraft = llmDraftsById.get(invoice.id);
          if (!debtor || !llmDraft) return null;
          return draftFromLlm(llmDraft, invoice, debtor);
        })
        .filter((d): d is ChaseDraft => d !== null);
      if (drafts.length !== invoices.length) {
        throw new Error("Live generation did not produce a draft for every invoice");
      }
      modelUsed = LIVE_MODEL;
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      audit.push(
        agentEvent(
          "live-generation-fallback",
          `Falling back to demo generator: ${reason}`,
        ),
      );
      drafts = buildDemoDrafts(invoices, debtorsById);
      modelUsed = LIVE_FALLBACK_MODEL_LABEL;
    }
  }

  audit.push(...collectGuardrailAuditEvents(drafts));
  audit.push(agentEvent("run-completed", `modelUsed=${modelUsed}, drafts=${drafts.length}`));

  return { drafts, modelUsed, audit };
}
