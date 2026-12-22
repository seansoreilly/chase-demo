# Chase

Chase is a demo of an AI-assisted accounts-receivable follow-up workflow. It
is aimed at engineers and hiring managers who want to see how an agent can
touch customer email and money with a human in control.

- **What it does:** an agent drafts chasing emails for 12 overdue invoices,
  with a tone that escalates (friendly, firm, final). Every draft waits in a
  queue for a person to approve, edit or reject it. Sending is simulated.
- **What is technically interesting:** tone and risk flags are decided in
  code, not by the model. A draft with a risk flag cannot be approved until
  the reviewer ticks an acknowledgement. Agent runs and every approve, edit,
  reject and send go to an audit log. A 22-case eval suite (66 checks) scores the drafting logic.
- **Try it:** `npm install && npm run dev`, open http://localhost:3000 and
  press "Run agent". Demo mode needs no API key.

![Dashboard with overdue totals, and an invoice table with risk flags](docs/images/dashboard.png)

![A draft for a final-notice invoice with two risk flags, agent reasoning, an editable email body and Approve, Reject and Send buttons](docs/images/approval.png)

**This is an independent portfolio project by Sean O'Reilly. It is not
affiliated with, endorsed by, or built using non-public Xero material.** The
UI borrows a Xero-inspired colour palette (blue, navy, generous rounding,
clean/friendly aesthetic) purely to give the demo a plausible AR-software
context. It doesn't talk to a real Xero organisation. All data is
Australian small-business fixtures, and currency throughout is AUD.

## Why this exists

Autonomous agents that touch customer communication and money need
guardrails, not just capability. Chase demonstrates a small set of patterns
for building that kind of agentic workflow responsibly:

- **Human-in-the-loop approval**: the agent never sends an email on its
  own; every draft is queued for a human to approve, edit, or reject. The
  Send button only works on approved or edited drafts, and it only simulates
  a send.
- **Guardrails**: risk flags are computed in code
  (`src/lib/agent/policy.ts`), never by the model: amount over $10,000,
  debtor notes mentioning a dispute, or more than 60 days overdue. Tone is
  also set in code: up to 20 days is friendly, up to 45 is firm, more is
  final. Flagged drafts need an acknowledgement before the Approve button
  works.
- **Auditability**: agent runs, guardrail flags and each approve, edit, reject
  and send are recorded to an audit log. It records that an edit happened, not
  the text that changed.
- **Evals**: a small eval harness scores the agent's drafting behaviour
  against known cases, so quality/regressions are measurable rather than
  vibes-based.

## Architecture

```
DataProvider (seeded demo data today; a XeroApiProvider could
implement the same interface against the real Xero Accounting
API later)
        │
        ▼
  Agent API route (template drafting in "demo" mode, Claude drafting in
  "live" mode)
        │
        ▼
  Approval UI (dashboard → draft review → approve/edit/reject)
        │
        ▼
  Audit log (every agent + human action)

Eval harness (`npm run evals`) exercises the same agent logic
offline against fixed cases and writes a scored results file.
```

- `src/lib/types.ts`: shared types for debtors, invoices, chase drafts,
  audit events, and eval results.
- `src/lib/data/provider.ts` / `src/lib/data/seed.ts`: the `DataProvider`
  interface and its seeded implementation (8 debtors, 12 overdue invoices).
- `src/app`: Next.js App Router UI.
- `evals/`: the eval harness (`npm run evals`).
- `e2e/`: Playwright end-to-end specs.

## Quickstart

```bash
npm install
cp .env.example .env.local   # optional: add ANTHROPIC_API_KEY for "live" mode
npm run dev                  # http://localhost:3000
```

Other useful commands:

```bash
npm run test       # unit tests (Vitest)
npm run test:watch # unit tests in watch mode
npm run test:e2e   # end-to-end tests (Playwright)
npm run evals      # run the agent eval suite
npm run lint       # ESLint
npm run build      # production build
```

CI (`.github/workflows/ci.yml`) runs lint, typecheck, unit tests, evals and
the build on every pull request and push to main. It needs no secrets. It
does not run the Playwright specs.

By default the app runs in `demo` mode (`NEXT_PUBLIC_DEFAULT_MODE=demo`),
which uses seeded data and doesn't require an API key. Set
`ANTHROPIC_API_KEY` and pick "Live" in the agent controls to exercise live
agent drafting.

## Known limits

- Demo mode uses fixed templates, not a model. The 100% eval score in the
  panel is the template output scored against rules written for it, so it
  shows the harness works, not that a model drafts well.
- The risk acknowledgement gates only the Approve button. Editing a flagged
  draft marks it "edited", which enables Send without the acknowledgement.
- Live mode (`claude-sonnet-5` through the Anthropic SDK) is unit tested with
  a mocked SDK only, and the committed eval results do not cover it. If a live
  call fails, the run falls back to the demo templates and logs that in the audit log.
- The tone check in the evals is a keyword heuristic, not a judge of prose.
- There is no Xero integration. Data is 8 fixed debtors and 12 invoices.
- No emails are sent, and there is no login or server-side storage. State
  is kept in the browser's local storage.
- The Playwright specs (`npm run test:e2e`) start the dev server on port
  3000 and are not run in CI.
