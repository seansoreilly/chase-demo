import { NextResponse } from "next/server";
import type { AgentRunRequest, Debtor, Invoice } from "@/lib/types";
import { generateDrafts } from "@/lib/agent/generate";

export const runtime = "nodejs";

function isInvoice(value: unknown): value is Invoice {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.id === "string" &&
    typeof v.number === "string" &&
    typeof v.debtorId === "string" &&
    typeof v.amountDue === "number" &&
    typeof v.total === "number" &&
    v.currency === "AUD" &&
    typeof v.issueDate === "string" &&
    typeof v.dueDate === "string" &&
    typeof v.daysOverdue === "number" &&
    (v.status === "overdue" || v.status === "paid" || v.status === "pending")
  );
}

function isDebtor(value: unknown): value is Debtor {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.id === "string" &&
    typeof v.name === "string" &&
    typeof v.email === "string" &&
    (v.phone === undefined || typeof v.phone === "string") &&
    typeof v.notes === "string"
  );
}

function isAgentRunRequest(value: unknown): value is AgentRunRequest {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    Array.isArray(v.invoices) &&
    v.invoices.every(isInvoice) &&
    Array.isArray(v.debtors) &&
    v.debtors.every(isDebtor) &&
    (v.mode === "live" || v.mode === "demo")
  );
}

export async function POST(request: Request): Promise<NextResponse> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON" }, { status: 400 });
  }

  if (!isAgentRunRequest(body)) {
    return NextResponse.json(
      { error: "Request body must be an AgentRunRequest: { invoices, debtors, mode }" },
      { status: 400 },
    );
  }

  const response = await generateDrafts(body);
  return NextResponse.json(response);
}
