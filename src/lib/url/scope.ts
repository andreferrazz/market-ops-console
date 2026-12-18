import type { DatasetIndex, Scope } from "@/lib/data/selectors";

/**
 * The drill path lives in the URL path: `/`, `/eu`, `/eu/de`, `/eu/de/veltrix`.
 * These two functions are the only place that mapping is written down.
 */

/** Returns null for a path that names something the dataset does not have. */
export function scopeFromPath(index: DatasetIndex, segments: readonly string[]): Scope | null {
  const [regionId, marketId, productId, ...rest] = segments;
  if (rest.length > 0) return null;
  if (regionId === undefined) return { level: "portfolio" };
  if (!index.dataset.regions.some((r) => r.id === regionId)) return null;
  if (marketId === undefined) return { level: "region", regionId };
  if (index.marketsById.get(marketId)?.regionId !== regionId) return null;
  if (productId === undefined) return { level: "market", marketId };
  if (!index.dataset.products.some((p) => p.id === productId)) return null;
  return { level: "product", marketId, productId };
}

export function pathForScope(index: DatasetIndex, scope: Scope): string {
  switch (scope.level) {
    case "portfolio":
      return "/";
    case "region":
      return `/${scope.regionId}`;
    case "market":
    case "product": {
      const regionId = index.marketsById.get(scope.marketId)?.regionId ?? "";
      const base = `/${regionId}/${scope.marketId}`;
      return scope.level === "product" ? `${base}/${scope.productId}` : base;
    }
  }
}

export interface Crumb {
  label: string;
  scope: Scope;
}

/** Portfolio first, the current scope last. */
export function trailFor(index: DatasetIndex, scope: Scope): Crumb[] {
  const trail: Crumb[] = [{ label: "Portfolio", scope: { level: "portfolio" } }];
  if (scope.level === "portfolio") return trail;

  const market = scope.level === "region" ? undefined : index.marketsById.get(scope.marketId);
  const regionId = scope.level === "region" ? scope.regionId : market?.regionId;
  const region = index.dataset.regions.find((r) => r.id === regionId);
  if (region)
    trail.push({
      label: region.name,
      scope: { level: "region", regionId: region.id },
    });
  if (market)
    trail.push({
      label: market.name,
      scope: { level: "market", marketId: market.id },
    });
  if (scope.level === "product") {
    const product = index.dataset.products.find((p) => p.id === scope.productId);
    if (product) trail.push({ label: product.name, scope });
  }
  return trail;
}

export function scopeLabel(index: DatasetIndex, scope: Scope): string {
  return trailFor(index, scope).at(-1)?.label ?? "Portfolio";
}
