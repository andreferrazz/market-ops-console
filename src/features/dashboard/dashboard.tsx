"use client";

import { AssistantPanel } from "@/features/assistant/assistant-panel";
import { StatusChip } from "@/components/status-chip";
import { useDatasetIndex } from "@/lib/data/use-dataset";
import { marketsIn } from "@/lib/data/selectors";
import { formatPeriod } from "@/lib/format";
import { scopeLabel } from "@/lib/url/scope";
import { MarketTree } from "./market-tree";
import { MarketsTable } from "./markets-table";
import { KpiTiles } from "./kpi-tiles";
import { Movers, NeedsAttention, RegionsVsForecast } from "./overview-panels";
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
  const grouped = scope.level === "portfolio" || scope.level === "region";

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
        <KpiTiles scope={scope} period={period} />
        {grouped && view === "executive" && (
          <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <NeedsAttention scope={scope} period={period} />
            <div className="flex flex-col gap-4">
              {scope.level === "portfolio" && <RegionsVsForecast period={period} />}
              <Movers scope={scope} period={period} />
            </div>
          </div>
        )}
        {grouped && (
          <section aria-labelledby="all-markets" className="flex flex-col gap-2">
            <h2 id="all-markets" className="font-display text-[15px] font-semibold">
              {scope.level === "portfolio"
                ? "All markets"
                : `Markets in ${scopeLabel(index, scope)}`}
            </h2>
            <MarketsTable scope={scope} period={period} dense={view === "analyst"} />
          </section>
        )}
        {scope.level === "market" && <ProductsTable marketId={scope.marketId} period={period} />}
      </main>
      {assistant && <AssistantPanel />}
    </div>
  );
}
