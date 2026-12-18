import {
  dehydrate,
  HydrationBoundary,
  type DehydratedState,
} from "@tanstack/react-query";
import { Suspense, type ReactNode } from "react";
import { getDataset } from "@/lib/data/dataset.server";
import { datasetQuery } from "@/lib/data/use-dataset";
import { getQueryClient } from "@/lib/query-client";

/**
 * The query cache, pre-filled with the dataset. Cached because building it
 * reads the clock (cache timestamps), which a prerendered page may not do.
 */
async function getDehydratedDataset(): Promise<DehydratedState> {
  "use cache";
  const queryClient = getQueryClient();
  queryClient.setQueryData(datasetQuery.queryKey, getDataset());
  return dehydrate(queryClient);
}

/**
 * Seeds the query cache on the server so the first paint already has data.
 * Client components below read it with `useDatasetIndex()`.
 */
export async function DatasetBoundary({
  children,
  fallback = null,
}: {
  children: ReactNode;
  fallback?: ReactNode;
}) {
  return (
    <HydrationBoundary state={await getDehydratedDataset()}>
      <Suspense fallback={fallback}>{children}</Suspense>
    </HydrationBoundary>
  );
}
