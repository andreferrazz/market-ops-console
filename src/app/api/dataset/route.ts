import { getDataset } from "@/lib/data/dataset.server";

// No request-time data is read, so this response is prerendered at build time.
export function GET() {
  return Response.json(getDataset());
}
