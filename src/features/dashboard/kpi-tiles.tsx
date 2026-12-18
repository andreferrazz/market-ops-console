"use client";

import type { ReactNode } from "react";
import { Sparkline } from "@/components/sparkline";
import { StatusGlyph, STATUS_LABEL } from "@/components/status-chip";
import { trailingRevenue } from "@/lib/data/insights";
import type { Period, Status } from "@/lib/data/schema";
import { countByStatus, kpisAt, marketsIn, type Scope } from "@/lib/data/selectors";
import { useDatasetIndex } from "@/lib/data/use-dataset";
import { formatCurrency, formatNumber, formatPercent, formatPeriod } from "@/lib/format";

const STATUSES: Status[] = ["on_track", "at_risk", "off_track"];
const GLYPH: Record<Status, string> = {
  on_track: "text-above",
  at_risk: "text-below",
  off_track: "text-ink",
};

function Tile({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="border-line bg-surface flex flex-col gap-0.5 rounded-(--radius-card) border p-4">
      <dt className="text-muted text-xs font-semibold tracking-wider uppercase">{label}</dt>
      {children}
    </div>
  );
}

const value = "font-display text-[26px] leading-tight font-semibold tabular-nums";
const detail = "text-muted text-xs tabular-nums";

/** The headline figures for a scope in one month. */
export function KpiTiles({ scope, period }: { scope: Scope; period: Period }) {
  const index = useDatasetIndex();
  const { currency, latestPeriod } = index.dataset.meta;
  const kpis = kpisAt(index, scope, period);
  const trend = trailingRevenue(index, scope, period);
  const gap = kpis.actual - kpis.forecast;
  const grouped = scope.level === "portfolio" || scope.level === "region";
  const counts = countByStatus(marketsIn(index, scope));

  return (
    <dl className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-3">
      <Tile label="Revenue">
        <dd className="flex items-end justify-between gap-2">
          <span className={value}>{formatCurrency(kpis.actual, currency)}</span>
          <Sparkline values={trend} className={gap >= 0 ? "text-above" : "text-below"} />
        </dd>
        <dd className={detail}>
          {formatCurrency(kpis.actual, currency, { compact: false })} · trend over {trend.length}{" "}
          months
        </dd>
      </Tile>
      <Tile label="Growth on prior year">
        <dd className={value}>{formatPercent(kpis.growthPct, { signed: true })}</dd>
        <dd className={detail}>from {formatCurrency(kpis.priorYear, currency)} a year earlier</dd>
      </Tile>
      <Tile label="Forecast attainment">
        <dd className={value}>{formatPercent(kpis.attainmentPct)}</dd>
        <dd
          className={`${detail} ${gap >= 0 ? "text-above-strong!" : "text-below-strong!"} font-semibold`}
        >
          {formatCurrency(Math.abs(gap), currency)} {gap >= 0 ? "above" : "below"} forecast
        </dd>
      </Tile>
      {grouped ? (
        <Tile label="Markets by status">
          <dd>
            <ul className="mt-1 flex flex-col gap-0.5 text-[13px]">
              {STATUSES.map((status) => (
                <li key={status} className="flex items-center gap-2">
                  <StatusGlyph status={status} className={GLYPH[status]} />
                  <span className="font-semibold tabular-nums">{counts[status]}</span>
                  {STATUS_LABEL[status].toLowerCase()}
                </li>
              ))}
            </ul>
          </dd>
          {period !== latestPeriod && (
            <dd className={detail}>Status is as of {formatPeriod(latestPeriod)}</dd>
          )}
        </Tile>
      ) : (
        <Tile label="Units">
          <dd className={value}>{formatNumber(kpis.units)}</dd>
          <dd className={detail}>
            {formatCurrency(kpis.actual / kpis.units, currency, { compact: false })} per unit
          </dd>
        </Tile>
      )}
    </dl>
  );
}
