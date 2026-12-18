import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Dashboard } from "@/features/dashboard/dashboard";
import { getDataset } from "@/lib/data/dataset.server";
import { indexDataset } from "@/lib/data/selectors";
import { scopeFromPath, scopeLabel } from "@/lib/url/scope";

type Props = PageProps<"/[[...path]]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const index = indexDataset(getDataset());
  const scope = scopeFromPath(index, (await params).path ?? []);
  return { title: scope ? scopeLabel(index, scope) : "Not found" };
}

export default async function DashboardPage({ params, searchParams }: Props) {
  const { path = [] } = await params;
  // Reading the query string makes this render per request, so a shared link's
  // period and view are already in the first HTML rather than patched in later.
  await searchParams;
  if (!scopeFromPath(indexDataset(getDataset()), path)) notFound();
  return <Dashboard />;
}
