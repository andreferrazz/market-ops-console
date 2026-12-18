"use client";

import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { datasetSchema, type Dataset } from "./schema";
import { indexDataset, type DatasetIndex } from "./selectors";

async function fetchDataset(): Promise<Dataset> {
  const response = await fetch("/api/dataset");
  if (!response.ok)
    throw new Error(`Dataset request failed (${response.status})`);
  return datasetSchema.parse(await response.json());
}

/**
 * The dataset is server state: fetched once, cached by TanStack Query, never
 * copied into component state. It does not change during a session, so it
 * never goes stale.
 */
export const datasetQuery = queryOptions({
  queryKey: ["dataset"],
  queryFn: fetchDataset,
  staleTime: Infinity,
});

export function useDatasetIndex(): DatasetIndex {
  const { data } = useSuspenseQuery(datasetQuery);
  return useMemo(() => indexDataset(data), [data]);
}
