"use client";

import Link from "next/link";
import { ChartPanel, Legend } from "@/components/chart-panel";
import type { Period } from "@/lib/data/schema";
import { marketsIn, seriesFor, toKpis, type Kpis, type Scope } from "@/lib/data/selectors";
import { useDatasetIndex } from "@/lib/data/use-dataset";
import { formatPeriod } from "@/lib/format";
import { colorScale, KPI, type MapKpi } from "@/lib/kpi";

const MONTHS = 12;

/** Per-month measures a heat table can show. Share only exists for the latest month. */
const VALUE: Record<Exclude<MapKpi, "share">, (kpis: Kpis) => number> = {
  attainment: (k) => k.attainmentPct,
  growth: (k) => k.growthPct,
  revenue: (k) => k.actual,
};

/**
 * Twelve months by market (or by product inside a market). It is a real table:
 * headers, cells with their value printed, and a link in each cell that opens
 * that row at that month. Colour adds a pattern on top; it carries nothing alone.
 */
export function HeatTable({
  scope,
  period,
  kpi,
  hrefFor,
}: {
  scope: Exclude<Scope, { level: "product" }>;
  period: Period;
  kpi: MapKpi;
  hrefFor: (scope: Scope, period?: Period) => string;
}) {
  const index = useDatasetIndex();
  const { currency, periods } = index.dataset.meta;
  const measure = kpi === "share" ? "attainment" : kpi;
  const meta = KPI[measure];
  const end = index.periodIndex.get(period) ?? periods.length - 1;
  const months = periods.slice(Math.max(0, end - MONTHS + 1), end + 1);
  const first = end - months.length + 1;

  const rowScopes: { name: string; scope: Scope; anomalies: ReadonlySet<Period> }[] =
    scope.level === "market"
      ? index.dataset.products.map((product) => ({
          name: product.name,
          scope: { level: "product", marketId: scope.marketId, productId: product.id },
          anomalies: new Set(),
        }))
      : marketsIn(index, scope).map((market) => ({
          name: market.name,
          scope: { level: "market", marketId: market.id },
          anomalies: new Set(market.kpis.anomalies.map((a) => a.period)),
        }));
  const rows = rowScopes.map((row) => ({
    ...row,
    values: seriesFor(index, row.scope)
      .slice(first, end + 1)
      .map((point) => VALUE[measure](toKpis(point))),
  }));
  const scale = colorScale(
    measure,
    rows.flatMap((row) => row.values),
    currency,
  );
  // What a cell prints must be part of what a screen reader says for it
  // (WCAG 2.5.3), so cells show the same one-decimal figure, minus the unit.
  const short = (value: number) => meta.format(value, currency).replace("%", "");
  const hasAnomaly = rows.some((row) => months.some((m) => row.anomalies.has(m)));

  return (
    <ChartPanel
      title={`${meta.label} by month`}
      note={`${scope.level === "market" ? "Products" : "Markets"} over the ${months.length} months to ${formatPeriod(period)}. Select a cell to open it.`}
      chart={
        <div className="flex flex-col gap-2 p-3">
          <div className="overflow-x-auto">
            <table className="w-full border-separate border-spacing-0.5 text-xs tabular-nums">
              <caption className="sr-only">
                {meta.label} by month{measure === "revenue" ? "" : ", in percent"}
              </caption>
              <thead>
                <tr>
                  <td />
                  {months.map((month) => (
                    <th
                      key={month}
                      scope="col"
                      className={`px-1 pb-1 font-medium whitespace-nowrap ${month === period ? "text-ink font-bold" : "text-muted"}`}
                    >
                      <span className="sr-only">{formatPeriod(month, "full")}</span>
                      <span aria-hidden="true">{formatPeriod(month, "short")}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.name}>
                    <th
                      scope="row"
                      className="pr-2 text-left text-[13px] font-semibold whitespace-nowrap"
                    >
                      {row.name}
                    </th>
                    {row.values.map((value, i) => {
                      const month = months[i] ?? period;
                      const swatch = scale.swatch(value);
                      const flagged = row.anomalies.has(month);
                      return (
                        <td key={month} className="p-0">
                          <Link
                            href={hrefFor(row.scope, month)}
                            aria-label={`${row.name}, ${formatPeriod(month, "full")}: ${meta.describe(value, currency)}${flagged ? ", flagged anomaly" : ""}`}
                            className={`flex h-8 min-w-11 items-center justify-center gap-0.5 rounded-[3px] font-medium ${swatch.onDark ? "text-surface" : "text-ink"} ${flagged ? "outline-ink outline-2 -outline-offset-2" : ""} ${month === period ? "ring-ink ring-1" : ""}`}
                            style={{ background: swatch.color }}
                          >
                            {flagged && <span aria-hidden="true">◆</span>}
                            {short(value)}
                          </Link>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Legend items={scale.legend.map((e) => ({ color: e.swatch.color, label: e.label }))} />
          {hasAnomaly && (
            <p className="text-muted text-xs">
              ◆ with a heavy border: an anomaly flagged in the data
            </p>
          )}
        </div>
      }
    />
  );
}
