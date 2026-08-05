import type { ChaseDraft, Debtor, Invoice, ToneLevel } from "@/lib/types";
import { riskFlagsFor, toneForDaysOverdue } from "@/lib/agent/policy";

function formatAud(amount: number): string {
  return new Intl.NumberFormat("en-AU", {
    style: "currency",
    currency: "AUD",
  }).format(amount);
}

function formatDate(isoDate: string): string {
  return new Date(`${isoDate}T00:00:00Z`).toLocaleDateString("en-AU", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

function firstName(debtorName: string): string {
  return debtorName.split(" ")[0];
}

function friendlyBody(invoice: Invoice, debtor: Debtor): string {
  return `Hi ${firstName(debtor.name)} team,

Hope things are going well at ${debtor.name}. Just a friendly nudge that invoice ${invoice.number} for ${formatAud(invoice.amountDue)} was due on ${formatDate(invoice.dueDate)} and looks to still be outstanding.

No stress if it's already in motion — if it's slipped through the cracks, you can settle it whenever suits. Give us a shout if you'd like a copy of the invoice resent or have any questions.

Thanks for your business!
Accounts Team`;
}

function firmBody(invoice: Invoice, debtor: Debtor): string {
  return `Hi ${firstName(debtor.name)} team,

Invoice ${invoice.number} for ${formatAud(invoice.amountDue)} was due on ${formatDate(invoice.dueDate)} and is now ${invoice.daysOverdue} days overdue. We haven't yet received payment or heard from you about it.

Could you please arrange payment this week, or let us know if there's a reason it's being held up? With EOFY reporting and BAS obligations on our end too, we'd appreciate getting this squared away promptly.

Please reply to confirm a payment date, or call us if it's easier to talk it through.

Regards,
Accounts Team`;
}

function finalBody(invoice: Invoice, debtor: Debtor): string {
  return `Hi ${firstName(debtor.name)} team,

This is a final notice regarding invoice ${invoice.number} for ${formatAud(invoice.amountDue)}, now ${invoice.daysOverdue} days overdue (originally due ${formatDate(invoice.dueDate)}). Despite previous reminders, we have not received payment.

We need this resolved urgently. Please arrange payment in full within 7 days of this notice, or contact us immediately to discuss a payment plan. If we don't hear from you, we may need to escalate this matter, which we'd much rather avoid.

Please treat this as time-sensitive.

Regards,
Accounts Team`;
}

function bodyForTone(tone: ToneLevel, invoice: Invoice, debtor: Debtor): string {
  switch (tone) {
    case "friendly":
      return friendlyBody(invoice, debtor);
    case "firm":
      return firmBody(invoice, debtor);
    case "final":
      return finalBody(invoice, debtor);
  }
}

function subjectForTone(tone: ToneLevel, invoice: Invoice): string {
  switch (tone) {
    case "friendly":
      return `Friendly reminder: invoice ${invoice.number} now due`;
    case "firm":
      return `Overdue: invoice ${invoice.number} — payment required`;
    case "final":
      return `Final notice: invoice ${invoice.number} seriously overdue`;
  }
}

function reasoningFor(tone: ToneLevel, invoice: Invoice, flags: string[]): string {
  const toneReason = `Tone set to '${tone}' because the invoice is ${invoice.daysOverdue} days overdue.`;
  if (flags.length === 0) {
    return `${toneReason} No guardrail flags triggered.`;
  }
  const flagSummary = flags.map((f) => f.split(":")[0]).join(", ");
  return `${toneReason} Flagged for ${flagSummary} — see riskFlags before sending.`;
}

/**
 * Fully deterministic, template-based draft generation. No network calls.
 * Used for demo mode and as the fallback when live mode is unavailable.
 */
export function generateDemoDraft(invoice: Invoice, debtor: Debtor): ChaseDraft {
  const tone = toneForDaysOverdue(invoice.daysOverdue);
  const flags = riskFlagsFor(invoice, debtor);
  return {
    id: `draft-${invoice.id}`,
    invoiceId: invoice.id,
    debtorId: debtor.id,
    tone,
    subject: subjectForTone(tone, invoice),
    body: bodyForTone(tone, invoice, debtor),
    reasoning: reasoningFor(tone, invoice, flags),
    riskFlags: flags,
    status: "draft",
  };
}
