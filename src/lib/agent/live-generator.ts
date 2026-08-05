import Anthropic from "@anthropic-ai/sdk";
import type { Debtor, Invoice } from "@/lib/types";
import { toneForDaysOverdue } from "@/lib/agent/policy";

export const LIVE_MODEL = "claude-sonnet-5";

const SUBMIT_DRAFTS_TOOL_NAME = "submit_chase_drafts";

export interface LlmDraft {
  invoiceId: string;
  subject: string;
  body: string;
  reasoning: string;
}

/**
 * Raw shape returned by the model via the forced tool call. We validate
 * every field before trusting it — the LLM is a text generator, not a
 * source of truth for anything structural.
 */
interface SubmitDraftsToolInput {
  drafts: Array<{
    invoiceId: string;
    subject: string;
    body: string;
    reasoning: string;
  }>;
}

function isSubmitDraftsToolInput(value: unknown): value is SubmitDraftsToolInput {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Record<string, unknown>;
  if (!Array.isArray(candidate.drafts)) return false;
  return candidate.drafts.every(
    (d) =>
      typeof d === "object" &&
      d !== null &&
      typeof (d as Record<string, unknown>).invoiceId === "string" &&
      typeof (d as Record<string, unknown>).subject === "string" &&
      typeof (d as Record<string, unknown>).body === "string" &&
      typeof (d as Record<string, unknown>).reasoning === "string",
  );
}

const submitDraftsTool: Anthropic.Messages.Tool = {
  name: SUBMIT_DRAFTS_TOOL_NAME,
  description:
    "Submit the generated invoice chase email drafts. Call this exactly once with one draft per invoice provided.",
  input_schema: {
    type: "object",
    properties: {
      drafts: {
        type: "array",
        description: "One chase email draft per invoice, in any order.",
        items: {
          type: "object",
          properties: {
            invoiceId: {
              type: "string",
              description: "The id of the invoice this draft is for, copied exactly from the input.",
            },
            subject: { type: "string", description: "Email subject line." },
            body: { type: "string", description: "Full email body, ready to send." },
            reasoning: {
              type: "string",
              description: "1-2 sentences explaining the tone choice for this draft.",
            },
          },
          required: ["invoiceId", "subject", "body", "reasoning"],
        },
      },
    },
    required: ["drafts"],
  },
};

function buildSystemPrompt(): string {
  return `You are an accounts-receivable assistant drafting invoice chase emails for an Australian small business using Xero.

Tone policy (fixed, not your decision — you will be told the required tone for each invoice, follow it exactly):
- "friendly": invoice is 0-20 days overdue. Warm, low-pressure, assume good faith.
- "firm": invoice is 21-45 days overdue. Direct and businesslike, request a payment date.
- "final": invoice is more than 45 days overdue. Urgent final notice, ask for payment within 7 days or contact to discuss a plan.

For each invoice you are given, write one email draft:
- Personalise using the debtor's name and notes where relevant.
- Reference the exact invoice number, amount due (AUD), and due date.
- Use natural Australian business English (light EOFY/BAS references are welcome where relevant, don't force it).
- Match the required tone exactly as specified for that invoice.
- Provide 1-2 sentences of reasoning explaining the tone choice.

You do not decide whether an invoice is high-value, disputed, or aged debt — that is handled separately. Focus only on writing the email.

Call the ${SUBMIT_DRAFTS_TOOL_NAME} tool exactly once with one draft per invoice provided, using the exact invoiceId given to you.`;
}

function buildUserPrompt(invoices: Invoice[], debtorsById: Map<string, Debtor>): string {
  const lines = invoices.map((invoice) => {
    const debtor = debtorsById.get(invoice.debtorId);
    const tone = toneForDaysOverdue(invoice.daysOverdue);
    return JSON.stringify({
      invoiceId: invoice.id,
      invoiceNumber: invoice.number,
      debtorName: debtor?.name ?? "Unknown",
      debtorNotes: debtor?.notes ?? "",
      amountDue: invoice.amountDue,
      currency: invoice.currency,
      dueDate: invoice.dueDate,
      daysOverdue: invoice.daysOverdue,
      requiredTone: tone,
    });
  });
  return `Generate one chase email draft per invoice below (one JSON object per line):\n\n${lines.join("\n")}`;
}

export class LiveGenerationError extends Error {}

/**
 * Calls the Anthropic API once, with a forced tool_use call, to get
 * parseable draft content back for every invoice. Throws LiveGenerationError
 * on any failure (missing key, API error, malformed/incomplete response) —
 * callers are expected to fall back to the demo generator.
 */
export async function generateLiveDrafts(
  invoices: Invoice[],
  debtors: Debtor[],
): Promise<LlmDraft[]> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new LiveGenerationError("ANTHROPIC_API_KEY is not set");
  }

  const debtorsById = new Map(debtors.map((d) => [d.id, d]));
  const client = new Anthropic({ apiKey });

  let response: Anthropic.Messages.Message;
  try {
    response = await client.messages.create({
      model: LIVE_MODEL,
      max_tokens: 4096,
      system: buildSystemPrompt(),
      messages: [{ role: "user", content: buildUserPrompt(invoices, debtorsById) }],
      tools: [submitDraftsTool],
      tool_choice: { type: "tool", name: SUBMIT_DRAFTS_TOOL_NAME },
    });
  } catch (error) {
    throw new LiveGenerationError(
      `Anthropic API request failed: ${error instanceof Error ? error.message : String(error)}`,
    );
  }

  const toolUseBlock = response.content.find(
    (block): block is Anthropic.Messages.ToolUseBlock => block.type === "tool_use",
  );
  if (!toolUseBlock || toolUseBlock.name !== SUBMIT_DRAFTS_TOOL_NAME) {
    throw new LiveGenerationError("Model response did not include the expected tool call");
  }
  if (!isSubmitDraftsToolInput(toolUseBlock.input)) {
    throw new LiveGenerationError("Model tool call input failed validation");
  }

  const invoiceIds = new Set(invoices.map((i) => i.id));
  const drafts: LlmDraft[] = toolUseBlock.input.drafts
    .filter((d) => invoiceIds.has(d.invoiceId))
    .map((d) => ({
      invoiceId: d.invoiceId,
      subject: d.subject.trim(),
      body: d.body.trim(),
      reasoning: d.reasoning.trim(),
    }));

  const returnedIds = new Set(drafts.map((d) => d.invoiceId));
  const missing = invoices.filter((i) => !returnedIds.has(i.id));
  if (missing.length > 0) {
    throw new LiveGenerationError(
      `Model response was missing drafts for ${missing.length} invoice(s)`,
    );
  }

  return drafts;
}
