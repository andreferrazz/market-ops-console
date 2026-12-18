"use client";

import Link from "next/link";
import { useDatasetIndex } from "@/lib/data/use-dataset";
import { kpisAt } from "@/lib/data/selectors";
import type { Period } from "@/lib/data/schema";
import { formatCurrency, formatNumber, formatPercent, formatPeriod } from "@/lib/format";
import { useScopeHref } from "./use-dashboard-state";

const th =
  "bg-ground text-ink-soft border-line border-b px-3 py-2 text-xs font-semibold text-right first:text-left";
const td = "border-line border-b px-3 py-2 text-right";

/** Every product in one market for one month, with the market total underneath. */
export function ProductsTable({ marketId, period }: { marketId: string; period: Period }) {
  const index = useDatasetIndex();
  const hrefFor = useScopeHref();
  const { currency } = index.dataset.meta;
  const market = index.marketsById.get(marketId);
  const total = kpisAt(index, { level: "market", marketId }, period);
  const money = (value: number) => formatCurrency(value, currency, { compact: false });

  return (
    <div className="border-line bg-surface overflow-x-auto rounded-(--radius-card) border">
      <table className="w-full min-w-[720px] border-separate border-spacing-0 tabular-nums">
        <caption className="sr-only">
          Products in {market?.name}, {formatPeriod(period, "full")}
        </caption>
        <thead>
          <tr>
            <th scope="col" className={th}>
              Product
            </th>
            <th scope="col" className={th}>
              Revenue
            </th>
            <th scope="col" className={th}>
              Forecast
            </th>
            <th scope="col" className={th}>
              Attainment
            </th>
            <th scope="col" className={th}>
              Growth
            </th>
            <th scope="col" className={th}>
              Units
            </th>
            <th scope="col" className={th}>
              Share of market
            </th>
          </tr>
        </thead>
        <tbody>
          {index.dataset.products.map((product) => {
            const scope = {
              level: "product",
              marketId,
              productId: product.id,
            } as const;
            const kpis = kpisAt(index, scope, period);
            return (
              <tr key={product.id}>
                <th scope="row" className={`${td} text-left! font-semibold`}>
                  <Link
                    href={hrefFor(scope)}
                    className="text-above hover:text-above-strong underline"
                  >
                    {product.name}
                  </Link>
                </th>
                <td className={td}>{money(kpis.actual)}</td>
                <td className={td}>{money(kpis.forecast)}</td>
                <td className={td}>{formatPercent(kpis.attainmentPct)}</td>
                <td className={td}>{formatPercent(kpis.growthPct, { signed: true })}</td>
                <td className={td}>{formatNumber(kpis.units)}</td>
                <td className={td}>{formatPercent((kpis.actual / total.actual) * 100)}</td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr className="font-bold">
            <th scope="row" className="border-ink border-t-2 px-3 py-2 text-left">
              {market?.name} total
            </th>
            <td className="border-ink border-t-2 px-3 py-2 text-right">{money(total.actual)}</td>
            <td className="border-ink border-t-2 px-3 py-2 text-right">{money(total.forecast)}</td>
            <td className="border-ink border-t-2 px-3 py-2 text-right">
              {formatPercent(total.attainmentPct)}
            </td>
            <td className="border-ink border-t-2 px-3 py-2 text-right">
              {formatPercent(total.growthPct, { signed: true })}
            </td>
            <td className="border-ink border-t-2 px-3 py-2 text-right">
              {formatNumber(total.units)}
            </td>
            <td className="border-ink border-t-2 px-3 py-2 text-right">
              {formatPercent(100, { digits: 0 })}
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
