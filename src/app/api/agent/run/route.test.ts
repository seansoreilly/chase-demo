import { describe, expect, it } from "vitest";
import { POST } from "@/app/api/agent/run/route";
import { getSeedData } from "@/lib/data/seed";

const { debtors, invoices } = getSeedData();

function jsonRequest(body: unknown): Request {
  return new Request("http://localhost/api/agent/run", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/agent/run", () => {
  it("returns drafts for a valid demo-mode request", async () => {
    const response = await POST(jsonRequest({ invoices, debtors, mode: "demo" }));
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.drafts).toHaveLength(invoices.length);
    expect(body.modelUsed).toBe("demo-template");
    expect(Array.isArray(body.audit)).toBe(true);
  });

  it("rejects malformed JSON with 400", async () => {
    const response = await POST(
      new Request("http://localhost/api/agent/run", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{not valid json",
      }),
    );
    expect(response.status).toBe(400);
  });

  it("rejects a body missing required fields with 400", async () => {
    const response = await POST(jsonRequest({ invoices, mode: "demo" }));
    expect(response.status).toBe(400);
  });

  it("rejects an invalid mode value with 400", async () => {
    const response = await POST(jsonRequest({ invoices, debtors, mode: "turbo" }));
    expect(response.status).toBe(400);
  });

  it("rejects malformed invoice entries with 400", async () => {
    const response = await POST(
      jsonRequest({ invoices: [{ id: "inv-1" }], debtors, mode: "demo" }),
    );
    expect(response.status).toBe(400);
  });
});
