import type { Market, Period, Region, Status } from "./schema";
import {
  kpisAt,
  marketsIn,
  seriesFor,
  type DatasetIndex,
  type Kpis,
  type Scope,
} from "./selectors";

/** The questions the overview answers, as pure functions over the dataset. */

export interface MarketFigures {
  market: Market;
  kpis: Kpis;
}

export function marketFigures(index: DatasetIndex, scope: Scope, period: Period): MarketFigures[] {
  return marketsIn(index, scope).map((market) => ({
    market,
    kpis: kpisAt(index, { level: "market", marketId: market.id }, period),
  }));
}

const SEVERITY: Record<Status, number> = { off_track: 0, at_risk: 1, on_track: 2 };

/** Markets that are not on track: worst status first, then furthest below forecast. */
export function needsAttention(figures: readonly MarketFigures[]): MarketFigures[] {
  return figures
    .filter((f) => f.market.kpis.status !== "on_track")
    .sort(
      (a, b) =>
        SEVERITY[a.market.kpis.status] - SEVERITY[b.market.kpis.status] ||
        a.kpis.attainmentPct - b.kpis.attainmentPct,
    );
}

/** The fastest growing and fastest shrinking markets, year on year. */
export function movers(figures: readonly MarketFigures[], count = 3) {
  const byGrowth = [...figures].sort((a, b) => b.kpis.growthPct - a.kpis.growthPct);
  const take = Math.min(count, Math.floor(byGrowth.length / 2));
  return { up: byGrowth.slice(0, take), down: byGrowth.slice(-take).reverse() };
}

export interface RegionFigures {
  region: Region;
  kpis: Kpis;
  marketCount: number;
}

export function regionFigures(index: DatasetIndex, period: Period): RegionFigures[] {
  return index.dataset.regions.map((region) => {
    const scope = { level: "region", regionId: region.id } as const;
    return {
      region,
      kpis: kpisAt(index, scope, period),
      marketCount: marketsIn(index, scope).length,
    };
  });
}

/** Revenue for the months up to and including `period`, at most `months` of them. */
export function trailingRevenue(
  index: DatasetIndex,
  scope: Scope,
  period: Period,
  months = 12,
): number[] {
  const end = index.periodIndex.get(period) ?? index.dataset.meta.periods.length - 1;
  return seriesFor(index, scope)
    .slice(Math.max(0, end - months + 1), end + 1)
    .map((point) => point.actual);
}
