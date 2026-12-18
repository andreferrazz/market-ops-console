import { queryOptions } from "@tanstack/react-query";
import { datasetSchema, type Dataset } from "./schema";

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
 *
 * Kept out of the "use client" hook file so the server can read the query key
 * when it seeds the cache.
 */
export const datasetQuery = queryOptions({
  queryKey: ["dataset"],
  queryFn: fetchDataset,
  staleTime: Infinity,
});
