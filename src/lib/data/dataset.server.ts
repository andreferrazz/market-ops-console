import "server-only";
import raw from "@/data/data.json";
import { datasetSchema, type Dataset } from "./schema";

let cached: Dataset | undefined;

/** The validated dataset. Throws at first use if `data.json` breaks the contract. */
export function getDataset(): Dataset {
  cached ??= datasetSchema.parse(raw);
  return cached;
}
