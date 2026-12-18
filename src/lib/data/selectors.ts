import type { Dataset, Market, Period, SeriesRow, Status } from "./schema";

/**
 * Pure functions that turn the fact table (`series`: market x product x month)
 * into the numbers the UI shows. Region and portfolio figures are sums over it.
 */

export type Scope =
  | { level: "portfolio" }
  | { level: "region"; regionId: string }
  | { level: "market"; marketId: string }
  | { level: "product"; marketId: string; productId: string };

export interface PeriodPoint {
  period: Period;
  actual: number;
  forecast: number;
  priorYear: number;
  units: number;
}

export interface Kpis extends PeriodPoint {
  /** Year on year: actual against the same month a year earlier, in percent. */
  growthPct: number;
  /** Actual as a percentage of forecast. */
  attainmentPct: number;
}

export interface DatasetIndex {
  dataset: Dataset;
  periodIndex: ReadonlyMap<Period, number>;
  /** marketId -> productId -> one row per period, in period order. */
  rows: ReadonlyMap<string, ReadonlyMap<string, readonly SeriesRow[]>>;
  marketsById: ReadonlyMap<string, Market>;
}

const indexCache = new WeakMap<Dataset, DatasetIndex>();

/** Builds the lookup tables once per dataset object. */
export function indexDataset(dataset: Dataset): DatasetIndex {
  const hit = indexCache.get(dataset);
  if (hit) return hit;

  const periodIndex = new Map(dataset.meta.periods.map((p, i) => [p, i]));
  const rows = new Map<string, Map<string, SeriesRow[]>>();
  for (const row of dataset.series) {
    let byProduct = rows.get(row.marketId);
    if (!byProduct) rows.set(row.marketId, (byProduct = new Map()));
    let list = byProduct.get(row.productId);
    if (!list) byProduct.set(row.productId, (list = []));
    list[periodIndex.get(row.period) ?? list.length] = row;
  }
  const index: DatasetIndex = {
    dataset,
    periodIndex,
    rows,
    marketsById: new Map(dataset.markets.map((m) => [m.id, m])),
  };
  indexCache.set(dataset, index);
  return index;
}

function marketIdsIn(index: DatasetIndex, scope: Scope): string[] {
  switch (scope.level) {
    case "portfolio":
      return index.dataset.markets.map((m) => m.id);
    case "region":
      return index.dataset.markets
        .filter((m) => m.regionId === scope.regionId)
        .map((m) => m.id);
    default:
      return [scope.marketId];
  }
}

/** Markets covered by a scope, in dataset order. */
export function marketsIn(index: DatasetIndex, scope: Scope): Market[] {
  return marketIdsIn(index, scope).flatMap(
    (id) => index.marketsById.get(id) ?? [],
  );
}

/** One summed point per period for everything inside the scope. */
export function seriesFor(index: DatasetIndex, scope: Scope): PeriodPoint[] {
  const points: PeriodPoint[] = index.dataset.meta.periods.map((period) => ({
    period,
    actual: 0,
    forecast: 0,
    priorYear: 0,
    units: 0,
  }));
  for (const marketId of marketIdsIn(index, scope)) {
    for (const [productId, list] of index.rows.get(marketId) ?? []) {
      if (scope.level === "product" && productId !== scope.productId) continue;
      list.forEach((row, i) => {
        const point = points[i];
        if (!point) return;
        point.actual += row.actual;
        point.forecast += row.forecast;
        point.priorYear += row.priorYear;
        point.units += row.units;
      });
    }
  }
  return points;
}

export function toKpis(point: PeriodPoint): Kpis {
  return {
    ...point,
    growthPct: (point.actual / point.priorYear - 1) * 100,
    attainmentPct: (point.actual / point.forecast) * 100,
  };
}

/** Totals and ratios for a scope in one period. */
export function kpisAt(
  index: DatasetIndex,
  scope: Scope,
  period: Period,
): Kpis {
  const i = index.periodIndex.get(period);
  const point = i === undefined ? undefined : seriesFor(index, scope)[i];
  if (!point) throw new Error(`Unknown period: ${period}`);
  return toKpis(point);
}

export function countByStatus(
  markets: readonly Market[],
): Record<Status, number> {
  const counts: Record<Status, number> = {
    on_track: 0,
    at_risk: 0,
    off_track: 0,
  };
  for (const market of markets) counts[market.kpis.status] += 1;
  return counts;
}
