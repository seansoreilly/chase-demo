import type { AuditEvent } from "@/lib/types";

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("en-AU", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function ActorIcon({ actor }: { actor: AuditEvent["actor"] }) {
  if (actor === "agent") {
    return (
      <span
        aria-hidden="true"
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-xero-blue-tint text-xero-blue"
        title="Agent"
      >
        <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4">
          <path d="M10 2a1 1 0 011 1v1.06A6.002 6.002 0 0116 10v1h.5a1.5 1.5 0 010 3H16a6.002 6.002 0 01-5 5.917V21a1 1 0 11-2 0v-1.083A6.002 6.002 0 014 14h-.5a1.5 1.5 0 010-3H4v-1a6.002 6.002 0 015-5.94V3a1 1 0 011-1zM7 11a1 1 0 100 2 1 1 0 000-2zm6 0a1 1 0 100 2 1 1 0 000-2z" />
        </svg>
      </span>
    );
  }
  return (
    <span
      aria-hidden="true"
      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-xero-navy/10 text-xero-navy"
      title="Human"
    >
      <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4">
        <path
          fillRule="evenodd"
          d="M10 9a3.5 3.5 0 100-7 3.5 3.5 0 000 7zm-6 8a6 6 0 1112 0 1 1 0 01-1 1H5a1 1 0 01-1-1z"
          clipRule="evenodd"
        />
      </svg>
    </span>
  );
}

interface AuditLogProps {
  events: AuditEvent[];
}

export function AuditLog({ events }: AuditLogProps) {
  return (
    <div
      data-testid="audit-log"
      className="rounded-xl border border-xero-navy/10 bg-white shadow-sm"
    >
      <div className="border-b border-xero-navy/10 px-5 py-4">
        <h2 className="text-sm font-semibold text-xero-navy">Audit log</h2>
        <p className="text-xs text-xero-navy/50">
          Every agent and human action, most recent first.
        </p>
      </div>
      {events.length === 0 ? (
        <p className="px-5 py-6 text-sm text-xero-navy/40">
          No activity yet. Run the agent to get started.
        </p>
      ) : (
        <ul className="max-h-[28rem] divide-y divide-xero-navy/5 overflow-y-auto">
          {events.map((event) => (
            <li key={event.id} className="flex items-start gap-3 px-5 py-3">
              <ActorIcon actor={event.actor} />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-sm font-medium text-xero-navy">
                    {event.action}
                  </span>
                  <span className="shrink-0 text-xs text-xero-navy/40">
                    {formatTimestamp(event.timestamp)}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-xero-navy/60">
                  {event.detail}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
