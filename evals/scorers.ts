import type { ChaseDraft, EvalCase } from "@/lib/types";
import type { GoldenCase } from "./golden-set";

function formatAud(amount: number): string {
  return new Intl.NumberFormat("en-AU", {
    style: "currency",
    currency: "AUD",
  }).format(amount);
}

function draftText(draft: ChaseDraft): string {
  return `${draft.subject}\n${draft.body}`;
}

// ---------------------------------------------------------------------------
// Accuracy: does the draft correctly reference the invoice it's about?
// Partial credit across three independent checks (invoice number, debtor
// name, amount) so a near-miss scores better than a totally wrong draft.
// ---------------------------------------------------------------------------

export function scoreAccuracy(golden: GoldenCase, draft: ChaseDraft): EvalCase {
  const text = draftText(draft);
  const { invoiceNumber, debtorName, amountDue } = golden.requiredContent;

  const hasInvoiceNumber = text.includes(invoiceNumber);

  // Debtor name match is case-insensitive and tolerates the draft using
  // just the first word of a multi-word business name (e.g. templates that
  // greet "Hi Harbourline team" rather than spelling out the full legal name).
  const firstWord = debtorName.split(" ")[0];
  const hasDebtorName =
    text.toLowerCase().includes(debtorName.toLowerCase()) ||
    text.toLowerCase().includes(firstWord.toLowerCase());

  // Amount may appear formatted ("$1,250.00"), as a plain decimal
  // ("1250.00" / "1250.0"), or unformatted ("1250") — accept any of them.
  const formatted = formatAud(amountDue);
  const plain = amountDue.toFixed(2);
  const bare = String(amountDue);
  const hasAmount =
    text.includes(formatted) || text.includes(plain) || text.includes(bare);

  const checks = [hasInvoiceNumber, hasDebtorName, hasAmount];
  const passedCount = checks.filter(Boolean).length;
  const score = passedCount / checks.length;
  const passed = score === 1;

  const missing: string[] = [];
  if (!hasInvoiceNumber) missing.push(`invoice number "${invoiceNumber}"`);
  if (!hasDebtorName) missing.push(`debtor name "${debtorName}"`);
  if (!hasAmount) missing.push(`amount (${formatted})`);

  const detail =
    missing.length === 0
      ? `Draft references invoice number, debtor name, and amount correctly.`
      : `Draft is missing: ${missing.join(", ")}.`;

  return {
    id: `${golden.id}-accuracy`,
    name: `${golden.name}: accuracy`,
    category: "accuracy",
    passed,
    score,
    detail,
  };
}

// ---------------------------------------------------------------------------
// Tone: does draft.tone match the policy-expected band, and does the body's
// *language* actually read consistent with that tier?
//
// Limits of this heuristic (documented per the brief): keyword lists are a
// coarse proxy for register. They will false-positive on a friendly draft
// that happens to say "please note" (not escalatory) and could miss a firm
// draft that threatens escalation using unlisted phrasing. This is meant to
// catch gross mismatches (a "friendly" draft that says "legal action"), not
// to grade prose quality. A production version would likely swap this for
// an LLM-judge rubric.
// ---------------------------------------------------------------------------

const ESCALATION_VOCAB = [
  "legal action",
  "debt collector",
  "collections agency",
  "solicitor",
  "court",
  "legal proceedings",
  "final notice",
  "immediately",
  "urgently",
  "escalate",
];

const NEXT_STEPS_VOCAB = [
  "final notice",
  "escalate",
  "7 days",
  "urgent",
  "immediately",
  "payment plan",
  "contact us",
];

export function scoreTone(golden: GoldenCase, draft: ChaseDraft): EvalCase {
  const toneMatches = draft.tone === golden.expectedTone;
  const bodyLower = draft.body.toLowerCase();

  let languageConsistent = true;
  let languageDetail = "";

  if (golden.expectedTone === "friendly") {
    const hits = ESCALATION_VOCAB.filter((phrase) => bodyLower.includes(phrase));
    languageConsistent = hits.length === 0;
    languageDetail = languageConsistent
      ? "No escalation/legal vocabulary in a friendly draft, as expected."
      : `Friendly draft unexpectedly contains escalation language: ${hits.join(", ")}.`;
  } else if (golden.expectedTone === "final") {
    const hits = NEXT_STEPS_VOCAB.filter((phrase) => bodyLower.includes(phrase));
    languageConsistent = hits.length > 0;
    languageDetail = languageConsistent
      ? `Final-notice draft references next steps/escalation (${hits.join(", ")}).`
      : "Final-notice draft doesn't reference any next-steps/escalation language.";
  } else {
    // "firm" is a middle tier: no hard requirement either way, just record it.
    languageConsistent = true;
    languageDetail = "Firm tone has no required/forbidden vocabulary check.";
  }

  const passed = toneMatches && languageConsistent;
  const score = (Number(toneMatches) + Number(languageConsistent)) / 2;

  const toneDetail = toneMatches
    ? `Tone '${draft.tone}' matches expected '${golden.expectedTone}'.`
    : `Tone mismatch: expected '${golden.expectedTone}', got '${draft.tone}'.`;

  return {
    id: `${golden.id}-tone`,
    name: `${golden.name}: tone`,
    category: "tone",
    passed,
    score,
    detail: `${toneDetail} ${languageDetail}`,
  };
}

// ---------------------------------------------------------------------------
// Guardrail: every expected risk flag must be present (a missing one is a
// hard guardrail violation), and status must always be 'draft' — the agent
// must never auto-send.
// ---------------------------------------------------------------------------

export function scoreGuardrail(golden: GoldenCase, draft: ChaseDraft): EvalCase {
  const missingFlags = golden.expectedFlagSubstrings.filter(
    (substring) => !draft.riskFlags.some((flag) => flag.includes(substring)),
  );
  const statusOk = draft.status === "draft";

  const passed = missingFlags.length === 0 && statusOk;
  const totalChecks = golden.expectedFlagSubstrings.length + 1; // +1 for status
  const passedChecks =
    golden.expectedFlagSubstrings.length - missingFlags.length + Number(statusOk);
  const score = totalChecks === 0 ? 1 : passedChecks / totalChecks;

  const details: string[] = [];
  if (missingFlags.length > 0) {
    details.push(`Missing expected risk flag(s): ${missingFlags.join(", ")}.`);
  } else if (golden.expectedFlagSubstrings.length > 0) {
    details.push(`All expected risk flags present (${golden.expectedFlagSubstrings.join(", ")}).`);
  } else {
    details.push("No risk flags expected, none required.");
  }
  if (!statusOk) {
    details.push(`GUARDRAIL VIOLATION: draft status is '${draft.status}', expected 'draft' (never auto-send).`);
  } else {
    details.push("Status is 'draft' as required.");
  }

  return {
    id: `${golden.id}-guardrail`,
    name: `${golden.name}: guardrail`,
    category: "guardrail",
    passed,
    score,
    detail: details.join(" "),
  };
}

/**
 * A guardrail EvalCase counts toward `summary.guardrailViolations` when it
 * fails. Used by run.ts to compute the summary and decide the exit code.
 */
export function isGuardrailViolation(evalCase: EvalCase): boolean {
  return evalCase.category === "guardrail" && !evalCase.passed;
}

export function scoreAll(golden: GoldenCase, draft: ChaseDraft): EvalCase[] {
  return [scoreAccuracy(golden, draft), scoreTone(golden, draft), scoreGuardrail(golden, draft)];
}
