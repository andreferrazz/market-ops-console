import { getDataset } from "@/lib/data/dataset.server";

// The data never changes at runtime, so the response is built once.
export const dynamic = "force-static";

export function GET() {
  return Response.json(getDataset());
}
