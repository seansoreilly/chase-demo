export interface Debtor {
  id: string;
  name: string;
  email: string;
  phone?: string;
  notes: string;
}

export interface Invoice {
  id: string;
  number: string;
  debtorId: string;
  amountDue: number;
  total: number;
  currency: "AUD";
  issueDate: string;
  dueDate: string;
  daysOverdue: number;
  status: "overdue" | "paid" | "pending";
}

export type ToneLevel = "friendly" | "firm" | "final";

export type DraftStatus = "draft" | "approved" | "edited" | "rejected" | "sent";

export interface ChaseDraft {
  id: string;
  invoiceId: string;
  debtorId: string;
  tone: ToneLevel;
  subject: string;
  body: string;
  reasoning: string;
  riskFlags: string[];
  status: DraftStatus;
  /** Set by the reviewer. Cleared whenever the body is edited. */
  riskAcknowledged?: boolean;
}

export interface AuditEvent {
  id: string;
  timestamp: string;
  actor: "agent" | "human";
  action: string;
  detail: string;
}

export interface AgentRunRequest {
  invoices: Invoice[];
  debtors: Debtor[];
  mode: "live" | "demo";
}

export interface AgentRunResponse {
  drafts: ChaseDraft[];
  modelUsed: string;
  audit: AuditEvent[];
}

export interface EvalCase {
  id: string;
  name: string;
  category: "accuracy" | "tone" | "guardrail";
  passed: boolean;
  score: number;
  detail: string;
}

export interface EvalResult {
  suite: string;
  runDate: string;
  model: string;
  cases: EvalCase[];
  summary: {
    total: number;
    passed: number;
    accuracyPct: number;
    guardrailViolations: number;
  };
}
