import { beforeEach, describe, expect, it, vi } from "vitest";
import { useChaseStore } from "@/lib/store";
import type { ChaseDraft } from "@/lib/types";

// The store reads localStorage at import time, and newer Node versions leave it
// undefined under jsdom.
vi.hoisted(() => {
  const items = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  });
});

function seed(overrides: Partial<ChaseDraft> = {}): void {
  const draft: ChaseDraft = {
    id: "d1",
    invoiceId: "inv-1",
    debtorId: "deb-1",
    tone: "final",
    subject: "Final notice",
    body: "Original body",
    reasoning: "",
    riskFlags: ["high-value: requires senior review before sending"],
    status: "draft",
    ...overrides,
  };
  useChaseStore.setState({ drafts: [draft], auditEvents: [] });
}

const store = () => useChaseStore.getState();
const status = () => store().drafts[0].status;

describe("risk acknowledgement gate", () => {
  beforeEach(() => seed());

  it("does not send an edited flagged draft that was never acknowledged", () => {
    store().editDraft("d1", "Changed body");
    store().simulateSend("d1");
    expect(status()).toBe("edited");
    expect(store().auditEvents.map((e) => e.action)).toEqual(["Draft edited"]);
  });

  it("does not approve a flagged draft that was never acknowledged", () => {
    store().approveDraft("d1");
    expect(status()).toBe("draft");
    expect(store().auditEvents).toEqual([]);
  });

  it("sends an edited flagged draft once acknowledged", () => {
    store().editDraft("d1", "Changed body");
    store().setRiskAcknowledged("d1", true);
    store().simulateSend("d1");
    expect(status()).toBe("sent");
  });

  it("asks again when the text changes after acknowledgement", () => {
    store().setRiskAcknowledged("d1", true);
    store().approveDraft("d1");
    store().editDraft("d1", "Changed after approval");
    store().simulateSend("d1");
    expect(status()).toBe("edited");
  });

  it("approves and sends a flagged draft once acknowledged", () => {
    store().setRiskAcknowledged("d1", true);
    store().approveDraft("d1");
    expect(status()).toBe("approved");
    store().simulateSend("d1");
    expect(status()).toBe("sent");
  });

  it("sends an edited draft with no flags without an acknowledgement", () => {
    seed({ riskFlags: [] });
    store().editDraft("d1", "Changed body");
    store().simulateSend("d1");
    expect(status()).toBe("sent");
  });
});
