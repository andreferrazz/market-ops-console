"use client";

import { StatusChip } from "@/components/status-chip";
import { useDatasetIndex } from "@/lib/data/use-dataset";
import { kpisAt, marketsIn, type Scope } from "@/lib/data/selectors";
import type { Period } from "@/lib/data/schema";
import {
  formatCurrency,
  formatNumber,
  formatPercent,
  formatPeriod,
} from "@/lib/format";

const th =
  "bg-ground text-ink-soft border-line border-b px-3 py-2 text-xs font-semibold";
const td = "border-line border-b px-3 py-2 group-last:border-b-0";

export function MarketsTable({
  scope,
  period,
}: {
  scope: Scope;
  period: Period;
}) {
  const index = useDatasetIndex();
  const { currency } = index.dataset.meta;
  const regionName = new Map(index.dataset.regions.map((r) => [r.id, r.name]));

  return (
    <div className="border-line bg-surface overflow-x-auto rounded-(--radius-card) border">
      <table className="w-full min-w-[720px] border-separate border-spacing-0 tabular-nums">
        <caption className="sr-only">
          Markets, {formatPeriod(period, "full")}: revenue, growth, share,
          forecast attainment and status
        </caption>
        <thead>
          <tr>
            <th scope="col" className={`${th} text-left`}>
              Market
            </th>
            <th scope="col" className={`${th} text-left`}>
              Region
            </th>
            <th scope="col" className={`${th} text-right`}>
              Revenue
            </th>
            <th scope="col" className={`${th} text-right`}>
              Growth
            </th>
            <th scope="col" className={`${th} text-right`}>
              Share
            </th>
            <th scope="col" className={`${th} text-right`}>
              Attainment
            </th>
            <th scope="col" className={`${th} text-right`}>
              Units
            </th>
            <th scope="col" className={`${th} text-left`}>
              Status
            </th>
          </tr>
        </thead>
        <tbody>
          {marketsIn(index, scope).map((market) => {
            const kpis = kpisAt(
              index,
              { level: "market", marketId: market.id },
              period,
            );
            return (
              <tr key={market.id} className="group">
                <th scope="row" className={`${td} text-left font-semibold`}>
                  {market.name}
                </th>
                <td className={`${td} text-muted text-left`}>
                  {regionName.get(market.regionId)}
                </td>
                <td className={`${td} text-right`}>
                  {formatCurrency(kpis.actual, currency)}
                </td>
                <td className={`${td} text-right`}>
                  {formatPercent(kpis.growthPct, { signed: true })}
                </td>
                <td className={`${td} text-right`}>
                  {formatPercent(market.kpis.sharePct)}
                </td>
                <td className={`${td} text-right`}>
                  {formatPercent(kpis.attainmentPct)}
                </td>
                <td className={`${td} text-right`}>
                  {formatNumber(kpis.units)}
                </td>
                <td className={`${td} text-left`}>
                  <StatusChip status={market.kpis.status} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
