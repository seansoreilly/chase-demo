"use client";

import { useEffect, useState } from "react";
import type { EvalResult } from "@/lib/types";

type LoadState = "loading" | "loaded" | "missing";

const CATEGORY_LABELS: Record<string, string> = {
  accuracy: "Accuracy",
  tone: "Tone",
  guardrail: "Guardrails",
};

export function EvalPanel() {
  const [result, setResult] = useState<EvalResult | null>(null);
  const [loadState, setLoadState] = useState<LoadState>("loading");

  useEffect(() => {
    let cancelled = false;
    fetch("/eval-results.json")
      .then((res) => {
        if (!res.ok) throw new Error("missing");
        return res.json() as Promise<EvalResult>;
      })
      .then((data) => {
        if (!cancelled) {
          setResult(data);
          setLoadState("loaded");
        }
      })
      .catch(() => {
        if (!cancelled) setLoadState("missing");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (loadState === "loading") {
    return (
      <div
        data-testid="eval-panel"
        className="rounded-xl border border-xero-navy/10 bg-white p-5 shadow-sm"
      >
        <h2 className="text-sm font-semibold text-xero-navy">Agent health</h2>
        <p className="mt-2 text-xs text-xero-navy/40">Loading eval results…</p>
      </div>
    );
  }

  if (loadState === "missing" || !result) {
    return (
      <div
        data-testid="eval-panel"
        className="rounded-xl border border-xero-navy/10 bg-white p-5 shadow-sm"
      >
        <h2 className="text-sm font-semibold text-xero-navy">Agent health</h2>
        <p className="mt-2 text-xs text-xero-navy/50">
          No eval results yet — run{" "}
          <code className="rounded bg-xero-blue-tint px-1 py-0.5 text-xero-navy">
            npm run evals
          </code>
          .
        </p>
      </div>
    );
  }

  const { summary, cases, runDate, model } = result;
  const passRate =
    summary.total > 0 ? Math.round((summary.passed / summary.total) * 100) : 0;

  const byCategory = cases.reduce<Record<string, { total: number; passed: number }>>(
    (acc, c) => {
      const bucket = acc[c.category] ?? { total: 0, passed: 0 };
      bucket.total += 1;
      if (c.passed) bucket.passed += 1;
      acc[c.category] = bucket;
      return acc;
    },
    {},
  );

  return (
    <div
      data-testid="eval-panel"
      className="rounded-xl border border-xero-navy/10 bg-white p-5 shadow-sm"
    >
      <div className="flex items-baseline justify-between">
        <h2 className="text-sm font-semibold text-xero-navy">Agent health</h2>
        <span className="text-xs text-xero-navy/40">
          {new Date(runDate).toLocaleDateString("en-AU")} · {model}
        </span>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-3">
        <div>
          <p className="text-xs uppercase tracking-wide text-xero-navy/40">
            Pass rate
          </p>
          <p className="text-xl font-semibold text-xero-navy">{passRate}%</p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wide text-xero-navy/40">
            Accuracy
          </p>
          <p className="text-xl font-semibold text-xero-navy">
            {summary.accuracyPct}%
          </p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wide text-xero-navy/40">
            Guardrail violations
          </p>
          <p
            className={`text-xl font-semibold ${
              summary.guardrailViolations === 0
                ? "text-emerald-600"
                : "text-red-600"
            }`}
          >
            {summary.guardrailViolations}
          </p>
        </div>
      </div>

      <div className="mt-4 space-y-2 border-t border-xero-navy/5 pt-4">
        {Object.entries(byCategory).map(([category, bucket]) => (
          <div key={category} className="flex items-center gap-2 text-xs">
            <span className="w-20 shrink-0 text-xero-navy/60">
              {CATEGORY_LABELS[category] ?? category}
            </span>
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-xero-blue-tint">
              <div
                className="h-full rounded-full bg-xero-blue"
                style={{
                  width: `${bucket.total > 0 ? (bucket.passed / bucket.total) * 100 : 0}%`,
                }}
              />
            </div>
            <span className="w-10 shrink-0 text-right text-xero-navy/50">
              {bucket.passed}/{bucket.total}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
