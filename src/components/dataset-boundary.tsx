import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import { Suspense, type ReactNode } from "react";
import { getDataset } from "@/lib/data/dataset.server";
import { datasetQuery } from "@/lib/data/dataset-query";
import { getQueryClient } from "@/lib/query-client";

/**
 * Seeds the query cache on the server so the first paint already has data.
 * Client components below read it with `useDatasetIndex()`.
 */
export function DatasetBoundary({
  children,
  fallback = null,
}: {
  children: ReactNode;
  fallback?: ReactNode;
}) {
  const queryClient = getQueryClient();
  queryClient.setQueryData(datasetQuery.queryKey, getDataset());
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <Suspense fallback={fallback}>{children}</Suspense>
    </HydrationBoundary>
  );
}
