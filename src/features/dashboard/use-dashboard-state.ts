"use client";

import { useParams, useSearchParams } from "next/navigation";
import {
  parseAsArrayOf,
  parseAsBoolean,
  parseAsString,
  parseAsStringLiteral,
  useQueryStates,
} from "nuqs";
import { useCallback, useMemo } from "react";
import type { Period } from "@/lib/data/schema";
import type { Scope } from "@/lib/data/selectors";
import { MAP_KPIS } from "@/lib/kpi";
import { useDatasetIndex } from "@/lib/data/use-dataset";
import { pathForScope, scopeFromPath } from "@/lib/url/scope";

/*
 * Client state that belongs in the URL: where you are (path) and how you are
 * looking at it (query string). Nothing here is duplicated in component state,
 * so a copied link reproduces the view and back/forward replays each step.
 */

export const VIEWS = ["executive", "analyst"] as const;
export type View = (typeof VIEWS)[number];

/** The drill level, read from the URL path. Unknown paths never reach here (the page 404s). */
export function useScope(): Scope {
  const index = useDatasetIndex();
  const { path } = useParams<{ path?: string[] }>();
  return useMemo(() => scopeFromPath(index, path ?? []) ?? { level: "portfolio" }, [index, path]);
}

/** Period, map KPI, comparison set, audience view and panel, read from the query string. */
export function useFilters() {
  const index = useDatasetIndex();
  const { periods, latestPeriod } = index.dataset.meta;
  const parsers = useMemo(
    () => ({
      // An unknown value falls back to the default instead of breaking the page.
      period: parseAsStringLiteral(periods).withDefault(latestPeriod),
      kpi: parseAsStringLiteral(MAP_KPIS).withDefault("attainment"),
      compare: parseAsArrayOf(parseAsString).withDefault([]),
      view: parseAsStringLiteral(VIEWS).withDefault("executive"),
      assistant: parseAsBoolean.withDefault(true),
    }),
    [periods, latestPeriod],
  );
  const [filters, setFilters] = useQueryStates(parsers, { history: "push" });
  return { ...filters, setFilters };
}

/**
 * Builds a link to another drill level that keeps the current filters.
 * Pass a period to land on that month as well.
 */
export function useScopeHref(): (scope: Scope, period?: Period) => string {
  const index = useDatasetIndex();
  const search = useSearchParams().toString();
  return useCallback(
    (scope: Scope, period?: Period) => {
      const params = new URLSearchParams(search);
      if (period === index.dataset.meta.latestPeriod) params.delete("period");
      else if (period) params.set("period", period);
      const query = params.toString();
      return pathForScope(index, scope) + (query ? `?${query}` : "");
    },
    [index, search],
  );
}
