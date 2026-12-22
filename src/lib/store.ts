import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { AuditEvent, ChaseDraft, Debtor, Invoice, AgentRunResponse } from "@/lib/types";
import { getSeedData } from "@/lib/data/seed";

export type AgentMode = "live" | "demo";
export type AgentRunStatus = "idle" | "running" | "done" | "error";

const DEFAULT_MODE: AgentMode =
  (process.env.NEXT_PUBLIC_DEFAULT_MODE as AgentMode | undefined) ?? "demo";

function makeAuditEvent(action: string, detail: string): AuditEvent {
  return {
    id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    timestamp: new Date().toISOString(),
    actor: "human",
    action,
    detail,
  };
}

function risksCleared(draft: ChaseDraft): boolean {
  return draft.riskFlags.length === 0 || draft.riskAcknowledged === true;
}

export function canApproveDraft(draft: ChaseDraft): boolean {
  return draft.status === "draft" && risksCleared(draft);
}

export function canSendDraft(draft: ChaseDraft): boolean {
  return (
    draft.status === "approved" ||
    (draft.status === "edited" && risksCleared(draft))
  );
}

interface ChaseState {
  debtors: Debtor[];
  invoices: Invoice[];
  drafts: ChaseDraft[];
  auditEvents: AuditEvent[];
  runStatus: AgentRunStatus;
  runError: string | null;
  modelUsed: string | null;
  mode: AgentMode;

  setMode: (mode: AgentMode) => void;
  runAgent: () => Promise<void>;
  setRiskAcknowledged: (draftId: string, acknowledged: boolean) => void;
  approveDraft: (draftId: string) => void;
  rejectDraft: (draftId: string) => void;
  editDraft: (draftId: string, body: string) => void;
  simulateSend: (draftId: string) => void;
  reset: () => void;
}

const pristine = getSeedData();

export const useChaseStore = create<ChaseState>()(
  persist(
    (set, get) => ({
      debtors: pristine.debtors,
      invoices: pristine.invoices,
      drafts: [],
      auditEvents: [],
      runStatus: "idle",
      runError: null,
      modelUsed: null,
      mode: DEFAULT_MODE,

      setMode: (mode) => {
        set({ mode });
      },

      runAgent: async () => {
        const { debtors, invoices, mode } = get();
        set({ runStatus: "running", runError: null });
        try {
          const res = await fetch("/api/agent/run", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ invoices, debtors, mode }),
          });
          if (!res.ok) {
            throw new Error(`Agent run failed: ${res.status} ${res.statusText}`);
          }
          const data = (await res.json()) as AgentRunResponse;
          set((state) => ({
            drafts: data.drafts,
            modelUsed: data.modelUsed,
            runStatus: "done",
            auditEvents: [...data.audit, ...state.auditEvents],
          }));
        } catch (err) {
          set({
            runStatus: "error",
            runError: err instanceof Error ? err.message : "Unknown error running agent",
          });
        }
      },

      setRiskAcknowledged: (draftId, acknowledged) => {
        set((state) => ({
          drafts: state.drafts.map((d) =>
            d.id === draftId ? { ...d, riskAcknowledged: acknowledged } : d,
          ),
        }));
      },

      approveDraft: (draftId) => {
        const draft = get().drafts.find((d) => d.id === draftId);
        if (!draft || !canApproveDraft(draft)) {
          return;
        }
        set((state) => ({
          drafts: state.drafts.map((d) =>
            d.id === draftId ? { ...d, status: "approved" } : d,
          ),
          auditEvents: [
            makeAuditEvent(
              "Draft approved",
              `Approved ${draft.tone} chase for invoice tied to debtor ${draft.debtorId}.`,
            ),
            ...state.auditEvents,
          ],
        }));
      },

      rejectDraft: (draftId) => {
        const draft = get().drafts.find((d) => d.id === draftId);
        set((state) => ({
          drafts: state.drafts.map((d) =>
            d.id === draftId ? { ...d, status: "rejected" } : d,
          ),
          auditEvents: [
            makeAuditEvent(
              "Draft rejected",
              draft
                ? `Rejected ${draft.tone} chase for invoice tied to debtor ${draft.debtorId}.`
                : `Rejected draft ${draftId}.`,
            ),
            ...state.auditEvents,
          ],
        }));
      },

      editDraft: (draftId, body) => {
        set((state) => ({
          drafts: state.drafts.map((d) =>
            d.id === draftId
              ? { ...d, body, status: "edited", riskAcknowledged: false }
              : d,
          ),
          auditEvents: [
            makeAuditEvent("Draft edited", `Edited email body for draft ${draftId}.`),
            ...state.auditEvents,
          ],
        }));
      },

      simulateSend: (draftId) => {
        const draft = get().drafts.find((d) => d.id === draftId);
        if (!draft || !canSendDraft(draft)) {
          return;
        }
        set((state) => ({
          drafts: state.drafts.map((d) =>
            d.id === draftId ? { ...d, status: "sent" } : d,
          ),
          auditEvents: [
            makeAuditEvent(
              "Email sent (simulated)",
              `Simulated send of ${draft.tone} chase email "${draft.subject}". No email was actually sent.`,
            ),
            ...state.auditEvents,
          ],
        }));
      },

      reset: () => {
        set({
          debtors: pristine.debtors,
          invoices: pristine.invoices,
          drafts: [],
          auditEvents: [],
          runStatus: "idle",
          runError: null,
          modelUsed: null,
          mode: DEFAULT_MODE,
        });
      },
    }),
    {
      name: "chase-demo-state",
      partialize: (state) => ({
        drafts: state.drafts,
        auditEvents: state.auditEvents,
        runStatus: state.runStatus,
        modelUsed: state.modelUsed,
        mode: state.mode,
      }),
    },
  ),
);
