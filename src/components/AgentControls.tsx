"use client";

import { useChaseStore } from "@/lib/store";

export function AgentControls() {
  const mode = useChaseStore((s) => s.mode);
  const setMode = useChaseStore((s) => s.setMode);
  const runStatus = useChaseStore((s) => s.runStatus);
  const runError = useChaseStore((s) => s.runError);
  const modelUsed = useChaseStore((s) => s.modelUsed);
  const runAgent = useChaseStore((s) => s.runAgent);

  const isRunning = runStatus === "running";

  return (
    <div
      data-testid="agent-controls"
      className="flex flex-col gap-4 rounded-xl border border-xero-navy/10 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex flex-col gap-2">
        <span className="text-xs font-medium uppercase tracking-wide text-xero-navy/50">
          Agent mode
        </span>
        <div
          role="radiogroup"
          aria-label="Agent mode"
          className="inline-flex rounded-lg border border-xero-navy/10 bg-xero-blue-tint p-1 text-sm"
        >
          <button
            type="button"
            role="radio"
            aria-checked={mode === "demo"}
            data-testid="mode-demo"
            onClick={() => setMode("demo")}
            className={`rounded-md px-3 py-1.5 font-medium transition-colors ${
              mode === "demo"
                ? "bg-white text-xero-navy shadow-sm"
                : "text-xero-navy/60 hover:text-xero-navy"
            }`}
          >
            Demo mode — canned responses
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={mode === "live"}
            data-testid="mode-live"
            onClick={() => setMode("live")}
            className={`rounded-md px-3 py-1.5 font-medium transition-colors ${
              mode === "live"
                ? "bg-white text-xero-navy shadow-sm"
                : "text-xero-navy/60 hover:text-xero-navy"
            }`}
          >
            Live — Claude claude-sonnet-5
          </button>
        </div>
        {modelUsed && (
          <span className="text-xs text-xero-navy/50">
            Last run used model:{" "}
            <span className="font-medium text-xero-navy/70">{modelUsed}</span>
          </span>
        )}
        {runStatus === "error" && runError && (
          <span className="text-xs text-red-600">{runError}</span>
        )}
      </div>

      <button
        type="button"
        data-testid="run-agent-button"
        onClick={() => runAgent()}
        disabled={isRunning}
        className="inline-flex items-center justify-center gap-2 rounded-lg bg-xero-blue px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isRunning && (
          <span
            aria-hidden="true"
            className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white"
          />
        )}
        {isRunning ? "Running agent…" : "Run agent"}
      </button>
    </div>
  );
}
