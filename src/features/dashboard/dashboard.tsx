"use client";

import { AssistantPanel } from "@/features/assistant/assistant-panel";
import { StatusChip } from "@/components/status-chip";
import { useDatasetIndex } from "@/lib/data/use-dataset";
import { marketsIn } from "@/lib/data/selectors";
import { formatPeriod } from "@/lib/format";
import { scopeLabel } from "@/lib/url/scope";
import { MarketTree } from "./market-tree";
import { MarketsTable } from "./markets-table";
import { ScopeTotals } from "./portfolio-totals";
import { ProductsTable } from "./products-table";
import { useFilters, useScope } from "./use-dashboard-state";

export function Dashboard() {
  const index = useDatasetIndex();
  const scope = useScope();
  const { period, view, assistant } = useFilters();
  const { meta, products } = index.dataset;
  const market =
    scope.level === "market" || scope.level === "product"
      ? index.marketsById.get(scope.marketId)
      : undefined;
  const marketCount = marketsIn(index, scope).length;

  return (
    <div className="flex flex-1 flex-col md:flex-row md:flex-wrap md:items-start xl:min-h-0 xl:flex-nowrap xl:items-stretch">
      {view === "analyst" && <MarketTree />}
      <main id="main" className="flex min-w-0 flex-1 flex-col gap-4 p-6 xl:overflow-y-auto">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h1 className="font-display text-[28px] leading-tight font-semibold">
            {scope.level === "portfolio" ? "Portfolio overview" : scopeLabel(index, scope)}
          </h1>
          {market && scope.level === "market" && <StatusChip status={market.kpis.status} />}
          <p className="text-muted basis-full">
            {scope.level === "product" && market ? `${market.name} · ` : ""}
            {formatPeriod(period, "full")}
            {scope.level === "portfolio" || scope.level === "region"
              ? ` · ${marketCount} markets · ${products.length} products`
              : ""}
            {` · figures in ${meta.currency}`}
          </p>
        </div>
        <ScopeTotals scope={scope} period={period} />
        {(scope.level === "portfolio" || scope.level === "region") && (
          <MarketsTable scope={scope} period={period} dense={view === "analyst"} />
        )}
        {scope.level === "market" && <ProductsTable marketId={scope.marketId} period={period} />}
      </main>
      {assistant && <AssistantPanel />}
    </div>
  );
}
