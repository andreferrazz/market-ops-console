"use client";

import { useDatasetIndex } from "@/lib/data/use-dataset";
import { kpisAt, type Scope } from "@/lib/data/selectors";
import type { Period } from "@/lib/data/schema";
import { formatCurrency, formatPercent } from "@/lib/format";

/** The headline figures for a scope, as a labelled list. */
export function ScopeTotals({
  scope,
  period,
}: {
  scope: Scope;
  period: Period;
}) {
  const index = useDatasetIndex();
  const kpis = kpisAt(index, scope, period);
  const { currency } = index.dataset.meta;
  const items = [
    {
      label: "Revenue",
      value: formatCurrency(kpis.actual, currency),
      detail: formatCurrency(kpis.actual, currency, { compact: false }),
    },
    {
      label: "Growth on prior year",
      value: formatPercent(kpis.growthPct, { signed: true }),
    },
    { label: "Forecast attainment", value: formatPercent(kpis.attainmentPct) },
  ];
  return (
    <dl className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-3">
      {items.map((item) => (
        <div
          key={item.label}
          className="border-line bg-surface rounded-(--radius-card) border p-4"
        >
          <dt className="text-muted text-xs font-semibold tracking-wider uppercase">
            {item.label}
          </dt>
          <dd className="font-display text-[26px] font-semibold">
            {item.value}
          </dd>
          {item.detail && <dd className="text-muted text-xs">{item.detail}</dd>}
        </div>
      ))}
    </dl>
  );
}
