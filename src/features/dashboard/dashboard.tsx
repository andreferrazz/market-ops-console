"use client";

import dynamic from "next/dynamic";
import { HeatTable } from "@/features/charts/heat-table";
import { Radar } from "@/features/charts/radar";
import { TimeSeries } from "@/features/charts/time-series";
import { AssistantPanel } from "@/features/assistant/assistant-panel";
import { PanelBoundary } from "@/components/panel-boundary";
import { StatusChip } from "@/components/status-chip";
import { useDatasetIndex } from "@/lib/data/use-dataset";
import { marketsIn } from "@/lib/data/selectors";
import { formatPeriod } from "@/lib/format";
import { scopeLabel } from "@/lib/url/scope";
import { AnomalyCallout } from "./anomaly-callout";
import { MarketTree } from "./market-tree";
import { MarketsTable } from "./markets-table";
import { KpiTiles } from "./kpi-tiles";
import { Movers, NeedsAttention, RegionsVsForecast } from "./overview-panels";
import { ProductsTable } from "./products-table";
import { useFilters, useScope, useScopeHref } from "./use-dashboard-state";

/*
 * The map's country outlines are the heaviest thing on the page (about 30 KB
 * gzipped) and nobody reads them first. Loading the map after the page is
 * interactive keeps them out of both the HTML and the first script. The
 * placeholder holds the map's space so nothing jumps when it arrives.
 */
const MarketMap = dynamic(
  () => import("@/features/charts/market-map").then((module) => module.MarketMap),
  {
    ssr: false,
    loading: () => (
      <div
        role="status"
        className="border-line bg-surface text-muted flex h-[580px] items-center justify-center rounded-(--radius-card) border"
      >
        Loading the map…
      </div>
    ),
  },
);

export function Dashboard() {
  const index = useDatasetIndex();
  const scope = useScope();
  const { period, view, assistant, kpi, compare, setFilters } = useFilters();
  const hrefFor = useScopeHref();
  const analyst = view === "analyst";
  const { meta, products } = index.dataset;
  const market =
    scope.level === "market" || scope.level === "product"
      ? index.marketsById.get(scope.marketId)
      : undefined;
  const marketCount = marketsIn(index, scope).length;
  const grouped = scope.level === "portfolio" || scope.level === "region";
  // The market being viewed is always on the comparison; the URL holds the rest.
  const pinnedId = scope.level === "market" ? scope.marketId : undefined;
  const comparedIds = [...new Set([...(pinnedId ? [pinnedId] : []), ...compare])].filter((id) =>
    index.marketsById.has(id),
  );

  return (
    <div className="flex flex-1 flex-col md:flex-row md:flex-wrap md:items-start xl:min-h-0 xl:flex-nowrap xl:items-stretch">
      {view === "analyst" && <MarketTree />}
      <main
        id="main"
        tabIndex={-1}
        className="@container relative flex min-w-0 flex-1 flex-col gap-4 p-6 xl:overflow-y-auto"
      >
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
        <PanelBoundary name="The headline figures">
          <KpiTiles scope={scope} period={period} />
        </PanelBoundary>
        {market && scope.level === "market" && (
          <AnomalyCallout market={market} period={period} hrefFor={hrefFor} />
        )}
        {grouped && view === "executive" && (
          <div className="grid items-start gap-4 @4xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <PanelBoundary name="Needs attention">
              <NeedsAttention scope={scope} period={period} />
            </PanelBoundary>
            <div className="flex flex-col gap-4">
              <PanelBoundary name="The regional summary">
                {scope.level === "portfolio" && <RegionsVsForecast period={period} />}
                <Movers scope={scope} period={period} />
              </PanelBoundary>
            </div>
          </div>
        )}
        {grouped && (
          <div className="grid items-start gap-4 @6xl:grid-cols-2">
            <PanelBoundary name="The map">
              <MarketMap
                scope={scope}
                period={period}
                kpi={kpi}
                onKpiChange={(next) => void setFilters({ kpi: next })}
                hrefFor={hrefFor}
              />
            </PanelBoundary>
            <PanelBoundary name="The revenue chart">
              <TimeSeries
                scope={scope}
                period={period}
                onSelectPeriod={(next) => void setFilters({ period: next })}
              />
            </PanelBoundary>
          </div>
        )}
        {!grouped && (
          <PanelBoundary name="The revenue chart">
            <TimeSeries
              scope={scope}
              period={period}
              onSelectPeriod={(next) => void setFilters({ period: next })}
            />
          </PanelBoundary>
        )}
        {analyst && scope.level !== "product" && (
          <PanelBoundary name="The monthly table">
            <HeatTable scope={scope} period={period} kpi={kpi} hrefFor={hrefFor} />
          </PanelBoundary>
        )}
        {analyst && scope.level !== "product" && (
          <PanelBoundary name="The comparison">
            <Radar
              marketIds={comparedIds}
              pinnedId={pinnedId}
              period={period}
              onChange={(ids) => void setFilters({ compare: ids.filter((id) => id !== pinnedId) })}
            />
          </PanelBoundary>
        )}
        {grouped && (
          <section aria-labelledby="all-markets" className="flex flex-col gap-2">
            <h2 id="all-markets" className="font-display text-[15px] font-semibold">
              {scope.level === "portfolio"
                ? "All markets"
                : `Markets in ${scopeLabel(index, scope)}`}
            </h2>
            <PanelBoundary name="The markets table">
              <MarketsTable scope={scope} period={period} dense={view === "analyst"} />
            </PanelBoundary>
          </section>
        )}
        {scope.level === "market" && (
          <PanelBoundary name="The products table">
            <ProductsTable marketId={scope.marketId} period={period} />
          </PanelBoundary>
        )}
      </main>
      {assistant && (
        <PanelBoundary name="The assistant">
          <AssistantPanel />
        </PanelBoundary>
      )}
    </div>
  );
}
