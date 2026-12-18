"use client";

import { useSuspenseQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { datasetQuery } from "./dataset-query";
import { indexDataset, type DatasetIndex } from "./selectors";

export function useDatasetIndex(): DatasetIndex {
  const { data } = useSuspenseQuery(datasetQuery);
  return useMemo(() => indexDataset(data), [data]);
}
