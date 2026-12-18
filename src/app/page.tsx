import { DatasetBoundary } from "@/components/dataset-boundary";
import { MarketsTable } from "@/features/dashboard/markets-table";
import { ScopeTotals } from "@/features/dashboard/portfolio-totals";
import { getDataset } from "@/lib/data/dataset.server";
import { formatPeriod } from "@/lib/format";

export default function Home() {
  const { meta, markets, products } = getDataset();
  const period = meta.latestPeriod;
  return (
    <main id="main" className="flex flex-col gap-4 p-6">
      <div>
        <h1 className="font-display text-[28px] leading-tight font-semibold">
          Portfolio overview
        </h1>
        <p className="text-muted mt-1">
          {formatPeriod(period, "full")} · {markets.length} markets ·{" "}
          {products.length} products · figures in {meta.currency}
        </p>
      </div>
      <DatasetBoundary>
        <ScopeTotals scope={{ level: "portfolio" }} period={period} />
        <MarketsTable scope={{ level: "portfolio" }} period={period} />
      </DatasetBoundary>
    </main>
  );
}
