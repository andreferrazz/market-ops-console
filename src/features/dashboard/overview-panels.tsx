"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { StatusChip } from "@/components/status-chip";
import { marketFigures, movers, needsAttention, regionFigures } from "@/lib/data/insights";
import type { Period } from "@/lib/data/schema";
import type { Scope } from "@/lib/data/selectors";
import { useDatasetIndex } from "@/lib/data/use-dataset";
import { formatCurrency, formatPercent, formatPeriod } from "@/lib/format";
import { useScopeHref } from "./use-dashboard-state";

function Panel({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  const id = `panel-${title.toLowerCase().replace(/\W+/g, "-")}`;
  return (
    <section
      aria-labelledby={id}
      className="border-line bg-surface flex flex-col rounded-(--radius-card) border"
    >
      <div className="border-line flex flex-wrap items-baseline justify-between gap-x-3 border-b px-4 py-3">
        <h2 id={id} className="font-display text-[15px] font-semibold">
          {title}
        </h2>
        {note && <p className="text-muted text-xs">{note}</p>}
      </div>
      {children}
    </section>
  );
}

const rowLink =
  "hover:bg-ground border-line flex items-center gap-3 border-b px-4 py-2.5 group-last:border-b-0";

/** Markets off plan, worst first. Each row opens the market. */
export function NeedsAttention({ scope, period }: { scope: Scope; period: Period }) {
  const index = useDatasetIndex();
  const hrefFor = useScopeHref();
  const { currency, latestPeriod } = index.dataset.meta;
  const list = needsAttention(marketFigures(index, scope, period));
  return (
    <Panel
      title="Needs attention"
      note={period === latestPeriod ? undefined : `Status as of ${formatPeriod(latestPeriod)}`}
    >
      {list.length === 0 ? (
        <p className="text-muted px-4 py-6">Every market here is on track.</p>
      ) : (
        <ul>
          {list.map(({ market, kpis }) => {
            const gap = kpis.actual - kpis.forecast;
            const anomaly = market.kpis.anomalies.find((a) => a.period <= period);
            return (
              <li key={market.id} className="group">
                <Link href={hrefFor({ level: "market", marketId: market.id })} className={rowLink}>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold underline">{market.name}</span>
                      <StatusChip status={market.kpis.status} />
                    </span>
                    <span className="text-ink-soft block text-[13px]">
                      {formatCurrency(Math.abs(gap), currency)} {gap >= 0 ? "above" : "below"}{" "}
                      forecast · {formatPercent(kpis.growthPct, { signed: true })} on prior year
                      {anomaly && ` · ${formatPeriod(anomaly.period)}: ${anomaly.note}`}
                    </span>
                  </span>
                  <span className="font-display text-right text-lg font-semibold tabular-nums">
                    {formatPercent(kpis.attainmentPct)}
                    <span className="text-muted block font-sans text-[11px] font-medium">
                      of forecast
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

/** How far each region is from its forecast: bars grow right above it, left below. */
export function RegionsVsForecast({ period }: { period: Period }) {
  const index = useDatasetIndex();
  const hrefFor = useScopeHref();
  const regions = regionFigures(index, period);
  // Half the track is the largest gap on show, never less than five points.
  const reach = Math.max(5, ...regions.map((r) => Math.abs(r.kpis.attainmentPct - 100)));
  return (
    <Panel title="Regions against forecast" note="100% = on forecast">
      <ul>
        {regions.map(({ region, kpis, marketCount }) => {
          const delta = kpis.attainmentPct - 100;
          const width = `${(Math.abs(delta) / reach) * 50}%`;
          return (
            <li key={region.id} className="group">
              <Link href={hrefFor({ level: "region", regionId: region.id })} className={rowLink}>
                <span className="w-28 shrink-0">
                  <span className="font-semibold underline">{region.name}</span>
                  <span className="text-muted block text-xs">{marketCount} markets</span>
                </span>
                <span aria-hidden="true" className="bg-ground relative h-4 flex-1 rounded-sm">
                  <span className="bg-line-strong absolute inset-y-[-3px] left-1/2 w-px" />
                  <span
                    className={`absolute inset-y-0 ${delta >= 0 ? "bg-above left-1/2 rounded-r-sm" : "bg-below right-1/2 rounded-l-sm"}`}
                    style={{ width }}
                  />
                </span>
                <span className="w-16 shrink-0 text-right font-semibold tabular-nums">
                  {formatPercent(kpis.attainmentPct)}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

/** The markets growing fastest and slowest, year on year. */
export function Movers({ scope, period }: { scope: Scope; period: Period }) {
  const index = useDatasetIndex();
  const hrefFor = useScopeHref();
  const { up, down } = movers(marketFigures(index, scope, period));
  if (up.length === 0) return null;
  const column = (title: string, items: typeof up) => (
    <div className="flex-1 basis-40 px-4 py-3">
      <h3 className="text-muted mb-1 text-xs font-semibold tracking-wider uppercase">{title}</h3>
      <ol className="flex flex-col">
        {items.map(({ market, kpis }) => (
          <li key={market.id}>
            <Link
              href={hrefFor({ level: "market", marketId: market.id })}
              className="hover:bg-ground -mx-1.5 flex min-h-8 items-center justify-between gap-2 rounded px-1.5"
            >
              <span className="underline">{market.name}</span>
              <span
                className={`font-semibold tabular-nums ${kpis.growthPct >= 0 ? "text-above-strong" : "text-below-strong"}`}
              >
                {formatPercent(kpis.growthPct, { signed: true })}
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
  return (
    <Panel title="Biggest movers" note="Growth on prior year">
      <div className="divide-line flex flex-wrap divide-x">
        {column("Fastest", up)}
        {column("Slowest", down)}
      </div>
    </Panel>
  );
}
