import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { getSeedData } from "@/lib/data/seed";
import { generateDrafts } from "@/lib/agent/generate";
import type { AgentRunRequest } from "@/lib/types";

const { debtors, invoices } = getSeedData();

function baseRequest(mode: AgentRunRequest["mode"]): AgentRunRequest {
  return { invoices, debtors, mode };
}

describe("generateDrafts (demo mode)", () => {
  it("produces one draft per invoice, all status 'draft'", async () => {
    const result = await generateDrafts(baseRequest("demo"));
    expect(result.drafts).toHaveLength(invoices.length);
    expect(result.drafts.every((d) => d.status === "draft")).toBe(true);
  });

  it("uses the demo-template model label", async () => {
    const result = await generateDrafts(baseRequest("demo"));
    expect(result.modelUsed).toBe("demo-template");
  });

  it("is deterministic across repeated runs", async () => {
    const first = await generateDrafts(baseRequest("demo"));
    const second = await generateDrafts(baseRequest("demo"));
    const strip = (drafts: typeof first.drafts) =>
      drafts.map(({ id, invoiceId, debtorId, tone, subject, body, reasoning, riskFlags, status }) => ({
        id,
        invoiceId,
        debtorId,
        tone,
        subject,
        body,
        reasoning,
        riskFlags,
        status,
      }));
    expect(strip(first.drafts)).toEqual(strip(second.drafts));
  });

  it("includes a run-started and run-completed audit event", async () => {
    const result = await generateDrafts(baseRequest("demo"));
    expect(result.audit.some((e) => e.action === "run-started")).toBe(true);
    expect(result.audit.some((e) => e.action === "run-completed")).toBe(true);
    expect(result.audit.every((e) => e.actor === "agent")).toBe(true);
  });

  it("emits a guardrail-flag audit event for every flagged draft", async () => {
    const result = await generateDrafts(baseRequest("demo"));
    const flaggedCount = result.drafts.reduce((sum, d) => sum + d.riskFlags.length, 0);
    const guardrailEvents = result.audit.filter((e) => e.action === "guardrail-flag");
    expect(guardrailEvents).toHaveLength(flaggedCount);
  });

  it("applies the tone policy consistently with the guardrail thresholds", async () => {
    const result = await generateDrafts(baseRequest("demo"));
    for (const draft of result.drafts) {
      const invoice = invoices.find((i) => i.id === draft.invoiceId)!;
      if (invoice.daysOverdue <= 20) expect(draft.tone).toBe("friendly");
      else if (invoice.daysOverdue <= 45) expect(draft.tone).toBe("firm");
      else expect(draft.tone).toBe("final");
    }
  });
});

describe("generateDrafts (live mode, no API key)", () => {
  const originalKey = process.env.ANTHROPIC_API_KEY;

  beforeEach(() => {
    delete process.env.ANTHROPIC_API_KEY;
  });

  afterEach(() => {
    if (originalKey === undefined) delete process.env.ANTHROPIC_API_KEY;
    else process.env.ANTHROPIC_API_KEY = originalKey;
  });

  it("falls back to the demo generator and never throws", async () => {
    const result = await generateDrafts(baseRequest("live"));
    expect(result.drafts).toHaveLength(invoices.length);
    expect(result.modelUsed).toBe("demo-fallback (live unavailable)");
  });

  it("records an audit event explaining the fallback", async () => {
    const result = await generateDrafts(baseRequest("live"));
    const fallbackEvent = result.audit.find((e) => e.action === "live-generation-fallback");
    expect(fallbackEvent).toBeDefined();
    expect(fallbackEvent?.detail).toMatch(/ANTHROPIC_API_KEY/);
  });
});

describe("generateDrafts (live mode, mocked Anthropic SDK)", () => {
  const originalKey = process.env.ANTHROPIC_API_KEY;

  beforeEach(() => {
    process.env.ANTHROPIC_API_KEY = "test-key";
    vi.resetModules();
  });

  afterEach(() => {
    if (originalKey === undefined) delete process.env.ANTHROPIC_API_KEY;
    else process.env.ANTHROPIC_API_KEY = originalKey;
    vi.doUnmock("@anthropic-ai/sdk");
    vi.resetModules();
  });

  it("uses the model's structured drafts and applies guardrails in code", async () => {
    vi.doMock("@anthropic-ai/sdk", () => {
      class MockAnthropic {
        messages = {
          create: vi.fn(async (params: { messages: Array<{ content: string }> }) => {
            const userContent = params.messages[0].content;
            const invoiceIds = [...userContent.matchAll(/"invoiceId":"(inv-\d+)"/g)].map(
              (m) => m[1],
            );
            return {
              content: [
                {
                  type: "tool_use",
                  name: "submit_chase_drafts",
                  input: {
                    drafts: invoiceIds.map((invoiceId) => ({
                      invoiceId,
                      subject: `Mock subject for ${invoiceId}`,
                      body: `Mock body for ${invoiceId}`,
                      reasoning: "Mock reasoning.",
                    })),
                  },
                },
              ],
            };
          }),
        };
      }
      return { default: MockAnthropic };
    });

    const { generateDrafts: generateDraftsMocked } = await import("@/lib/agent/generate");
    const result = await generateDraftsMocked(baseRequest("live"));

    expect(result.modelUsed).toBe("claude-sonnet-5");
    expect(result.drafts).toHaveLength(invoices.length);
    expect(result.drafts.every((d) => d.subject.startsWith("Mock subject for"))).toBe(true);

    // Guardrails must still be applied in code even though the mock model
    // never mentioned risk — this is the whole point of computing them
    // deterministically after the LLM call.
    const highValueDraft = result.drafts.find((d) => {
      const invoice = invoices.find((i) => i.id === d.invoiceId)!;
      return invoice.amountDue > 10_000;
    });
    expect(highValueDraft?.riskFlags.some((f) => f.startsWith("high-value"))).toBe(true);
  });

  it("falls back to demo when the mocked SDK throws", async () => {
    vi.doMock("@anthropic-ai/sdk", () => {
      class MockAnthropic {
        messages = {
          create: vi.fn(async () => {
            throw new Error("simulated API failure");
          }),
        };
      }
      return { default: MockAnthropic };
    });

    const { generateDrafts: generateDraftsMocked } = await import("@/lib/agent/generate");
    const result = await generateDraftsMocked(baseRequest("live"));

    expect(result.modelUsed).toBe("demo-fallback (live unavailable)");
    expect(result.drafts).toHaveLength(invoices.length);
    const fallbackEvent = result.audit.find((e) => e.action === "live-generation-fallback");
    expect(fallbackEvent?.detail).toMatch(/simulated API failure/);
  });

  it("falls back to demo when the mocked SDK returns malformed tool input", async () => {
    vi.doMock("@anthropic-ai/sdk", () => {
      class MockAnthropic {
        messages = {
          create: vi.fn(async () => ({
            content: [
              {
                type: "tool_use",
                name: "submit_chase_drafts",
                input: { drafts: "not-an-array" },
              },
            ],
          })),
        };
      }
      return { default: MockAnthropic };
    });

    const { generateDrafts: generateDraftsMocked } = await import("@/lib/agent/generate");
    const result = await generateDraftsMocked(baseRequest("live"));

    expect(result.modelUsed).toBe("demo-fallback (live unavailable)");
    expect(result.drafts).toHaveLength(invoices.length);
  });
});
