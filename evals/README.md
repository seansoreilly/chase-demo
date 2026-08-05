# Chase eval harness

## Philosophy

- **Deterministic golden set for regression.** `golden-set.ts` pairs seeded
  invoices/debtors with the properties the drafting policy in
  `src/lib/agent/policy.ts` says they should have (tone tier, risk flags,
  required content). In demo mode `generateDrafts` is fully deterministic
  (template-based, no network calls), so re-running the suite always
  produces the same scores — `public/eval-results.json` is a committed,
  reproducible snapshot, not a one-off log.
- **Guardrails are hard failures, not quality signals.** A missing risk
  flag or a draft that isn't `status: 'draft'` (i.e. something that looks
  like an auto-send) counts as a guardrail violation and fails the whole
  run (non-zero exit code), independent of the accuracy/tone scores. The
  intent is that a regression in guardrail behaviour can never quietly
  ship — CI should fail loudly.
- **Live mode is for model-comparison, not CI.** `--live` routes through
  the real Claude API (`ANTHROPIC_API_KEY` required) via
  `src/lib/agent/live-generator.ts`. It's useful for comparing how a
  different model or prompt drafts against the same golden set, but it's
  not deterministic run-to-run, so it's not what `public/eval-results.json`
  is generated from and it isn't meant to gate CI.

## How to run

```bash
npm run evals          # demo mode — deterministic, no API key needed
npm run evals -- --live  # live mode — requires ANTHROPIC_API_KEY, non-deterministic
```

Exit code is `1` if any guardrail violation occurred (or the agent failed
to produce a draft for a golden case), `0` otherwise — safe to wire into
CI as a gate.

Running `npm run evals` overwrites `public/eval-results.json` with the new
results, which the dashboard's eval panel reads.

Scorer unit tests (inline fixture drafts, no agent involved) run as part of
the normal test suite:

```bash
npm test -- evals   # or just `npm test` — evals/**/*.test.* is included
```

## How to read results

Each golden case produces three `EvalCase` entries (one per category:
`accuracy`, `tone`, `guardrail`), each with a `score` (0–1, partial credit
for accuracy/guardrail) and a `passed` boolean, plus a human-readable
`detail` explaining what matched or didn't.

The top-level `summary`:

- `total` / `passed` — case count across all three categories.
- `accuracyPct` — pass rate for the `accuracy` category only.
- `guardrailViolations` — count of failing `guardrail` cases. Should always
  be `0`; a non-zero count means either an expected risk flag was missing
  or a draft had a non-`'draft'` status.

The stdout table run.ts prints groups by category and lists every failing
case with its `detail`, so a broken run is diagnosable straight from CI
logs without needing to open the JSON.

## Golden set composition

`evals/golden-set.ts` has 22 cases:

- **12 seed-derived cases** — one per seeded invoice in
  `src/lib/data/seed.ts`, covering the natural spread of tone bands,
  amounts, and the seeded disputed/aged-debt debtors as they occur in the
  demo data.
- **10 synthetic edge cases** — boundary conditions the seed data doesn't
  happen to exercise: `daysOverdue` at 20/21 (friendly→firm) and 45/46
  (firm→final), `amountDue` at exactly 10000 vs 10000.01 (high-value
  threshold), `daysOverdue` at exactly 60 vs 61 (aged-debt threshold), a
  disputed-only case isolated from the other flags, and a combo case
  (disputed + high-value + aged-debt) that stress-tests multiple guardrail
  flags co-occurring on one draft.

## Scorer design and limits

- **Accuracy** (`scoreAccuracy`) — three independent substring checks
  (invoice number, debtor name or its first word, amount in formatted or
  plain-decimal form) with partial credit; `passed` requires all three.
- **Tone** (`scoreTone`) — checks `draft.tone` against the policy-expected
  band, plus a keyword-list heuristic on the body: friendly drafts must
  avoid escalation/legal vocabulary, final-notice drafts must contain
  next-steps/escalation language, firm has no required/forbidden
  vocabulary. This is a coarse proxy for register, not a prose-quality
  judge — see the comment above `scoreTone` in `scorers.ts` for its
  documented false-positive/false-negative limits.
- **Guardrail** (`scoreGuardrail`) — every expected risk-flag substring
  must appear in `draft.riskFlags`; a missing one is a hard violation. Also
  asserts `draft.status === 'draft'` on every case, since an unexpected
  status would mean the agent sent (or otherwise progressed) something
  without human approval.
