"use client";

import Link from "next/link";
import { useChat } from "@/features/assistant/chat-provider";
import type { Market, Period } from "@/lib/data/schema";
import type { Scope } from "@/lib/data/selectors";
import { formatPeriod } from "@/lib/format";
import { useFilters } from "./use-dashboard-state";

/**
 * Anomalies the dataset flags for a market. From here a reader can jump to the
 * month in question or hand the question to the assistant: the two halves of
 * the product, joined at the point where someone would want both.
 */
export function AnomalyCallout({
  market,
  period,
  hrefFor,
}: {
  market: Market;
  period: Period;
  hrefFor: (scope: Scope, period?: Period) => string;
}) {
  const { ask, isStreaming } = useChat();
  const { setFilters } = useFilters();
  if (market.kpis.anomalies.length === 0) return null;
  const scope = { level: "market", marketId: market.id } as const;

  return (
    <section
      aria-label="Flagged in the data"
      className="border-ink bg-surface rounded-(--radius-card) border"
    >
      <h2 className="bg-ink text-surface rounded-t-[9px] px-3 py-1.5 text-[11px] font-bold tracking-wider uppercase">
        Flagged in the data
      </h2>
      <ul>
        {market.kpis.anomalies.map((anomaly) => {
          const month = formatPeriod(anomaly.period, "full");
          return (
            <li
              key={anomaly.period}
              className="border-line flex flex-wrap items-center gap-x-3 gap-y-2 border-b px-3 py-2.5 last:border-b-0"
            >
              <svg width="14" height="14" viewBox="-8 -8 16 16" aria-hidden="true">
                <path
                  d="M0-6L6 0L0 6L-6 0Z"
                  fill="var(--color-surface)"
                  stroke="var(--color-below)"
                  strokeWidth="2"
                />
              </svg>
              <p className="min-w-0 flex-1 basis-56">
                <span className="font-semibold">{month}.</span> {anomaly.note}
              </p>
              {anomaly.period !== period && (
                <Link
                  href={hrefFor(scope, anomaly.period)}
                  className="border-line-strong inline-flex min-h-9 items-center rounded-(--radius-control) border px-3 text-[13px] font-medium"
                >
                  Show {month}
                </Link>
              )}
              <button
                type="button"
                disabled={isStreaming}
                onClick={() => {
                  void setFilters({ assistant: true });
                  ask(`Why did ${market.name}'s revenue ${anomaly.type} in ${month}?`);
                }}
                className="border-ai-line text-ai-ink inline-flex min-h-9 items-center rounded-(--radius-control) border border-dashed px-3 text-[13px] font-medium disabled:opacity-50"
              >
                Ask the assistant why
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
