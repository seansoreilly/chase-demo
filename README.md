# Chase

Chase is a demo of an AI-assisted accounts-receivable follow-up workflow: an
agent triages overdue invoices, drafts personalised chasing emails with
escalating tone (friendly → firm → final), and queues every draft behind a
human approval gate with a full audit log. An eval-results panel shows how
the agent's drafting performs against a small accuracy/tone/guardrail suite.

**This is an independent portfolio project by Sean O'Reilly. It is not
affiliated with, endorsed by, or built using non-public Xero material.** The
UI borrows a Xero-inspired colour palette (blue, navy, generous rounding,
clean/friendly aesthetic) purely to give the demo a plausible AR-software
context — it doesn't talk to a real Xero organisation. All data is
Australian small-business fixtures, and currency throughout is AUD.

## Why this exists

Autonomous agents that touch customer communication and money need
guardrails, not just capability. Chase demonstrates a small set of patterns
for building that kind of agentic workflow responsibly:

- **Human-in-the-loop approval** — the agent never sends an email on its
  own; every draft is queued for a human to approve, edit, or reject.
- **Guardrails** — risk flags (e.g. large invoice amounts, disputed
  accounts) are surfaced on drafts so a human reviewer sees them before
  approving.
- **Auditability** — every agent and human action is recorded to an audit
  log, so the workflow can be reconstructed after the fact.
- **Evals** — a small eval harness scores the agent's drafting behaviour
  against known cases, so quality/regressions are measurable rather than
  vibes-based.

## Architecture

```
DataProvider (seeded demo data today; a XeroApiProvider could
implement the same interface against the real Xero Accounting
API later)
        │
        ▼
  Agent API route (Claude-powered drafting, "demo" or "live" mode)
        │
        ▼
  Approval UI (dashboard → draft review → approve/edit/reject)
        │
        ▼
  Audit log (every agent + human action)

Eval harness (`npm run evals`) exercises the same agent logic
offline against fixed cases and writes a scored results file.
```

- `src/lib/types.ts` — shared types for debtors, invoices, chase drafts,
  audit events, and eval results.
- `src/lib/data/provider.ts` / `src/lib/data/seed.ts` — the `DataProvider`
  interface and its seeded implementation (8 debtors, 12 overdue invoices).
- `src/app` — Next.js App Router UI.
- `evals/` — the eval harness (`npm run evals`).
- `e2e/` — Playwright end-to-end specs.

## Quickstart

```bash
npm install
cp .env.example .env.local   # add your ANTHROPIC_API_KEY to run in "live" mode
npm run dev                  # http://localhost:3000
```

Other useful commands:

```bash
npm run test       # unit tests (Vitest)
npm run test:watch # unit tests in watch mode
npm run test:e2e   # end-to-end tests (Playwright)
npm run evals      # run the agent eval suite
npm run build      # production build
```

By default the app runs in `demo` mode (`NEXT_PUBLIC_DEFAULT_MODE=demo`),
which uses seeded data and doesn't require an API key. Set
`ANTHROPIC_API_KEY` to exercise live agent drafting.
