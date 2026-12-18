import { z } from "zod";

/**
 * The typed contract for `data.json` (see docs/CONTRACT.md). Everything the
 * app knows about the dataset is inferred from these schemas, and the file is
 * validated against them on the server and again where the client receives it.
 */

export const periodSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);
export const statusSchema = z.enum(["on_track", "at_risk", "off_track"]);

const anomalySchema = z.object({
  period: periodSchema,
  type: z.string(),
  note: z.string(),
});

const marketSchema = z.object({
  id: z.string(),
  name: z.string(),
  iso3: z.string().length(3),
  iso2: z.string().length(2),
  regionId: z.string(),
  kpis: z.object({
    revenue: z.number(),
    growthPct: z.number(),
    sharePct: z.number(),
    forecastAttainmentPct: z.number(),
    status: statusSchema,
    anomalies: z.array(anomalySchema),
  }),
});

const seriesRowSchema = z.object({
  marketId: z.string(),
  productId: z.string(),
  period: periodSchema,
  actual: z.number(),
  forecast: z.number().positive(),
  units: z.number(),
  priorYear: z.number().positive(),
});

const namedSchema = z.object({ id: z.string(), name: z.string() });

export const datasetSchema = z
  .object({
    meta: z.object({
      currency: z.string().length(3),
      periods: z.array(periodSchema).min(1),
      latestPeriod: periodSchema,
      generatedAt: z.string(),
    }),
    regions: z.array(namedSchema),
    products: z.array(namedSchema),
    markets: z.array(marketSchema),
    series: z.array(seriesRowSchema),
  })
  .superRefine((data, ctx) => {
    // Referential integrity: a dangling id would otherwise surface as a
    // silently wrong total several components away from the cause.
    const regions = new Set(data.regions.map((r) => r.id));
    const products = new Set(data.products.map((p) => p.id));
    const markets = new Set(data.markets.map((m) => m.id));
    const periods = new Set(data.meta.periods);
    if (!periods.has(data.meta.latestPeriod)) {
      ctx.addIssue({
        code: "custom",
        message: "latestPeriod is not in periods",
      });
    }
    for (const market of data.markets) {
      if (!regions.has(market.regionId)) {
        ctx.addIssue({
          code: "custom",
          message: `market ${market.id} points at unknown region ${market.regionId}`,
        });
      }
    }
    const bad = data.series.find(
      (row) =>
        !markets.has(row.marketId) ||
        !products.has(row.productId) ||
        !periods.has(row.period),
    );
    if (bad) {
      ctx.addIssue({
        code: "custom",
        message: `series row ${bad.marketId}/${bad.productId}/${bad.period} points at an unknown id`,
      });
    }
  });

export type Dataset = z.infer<typeof datasetSchema>;
export type Market = Dataset["markets"][number];
export type Region = Dataset["regions"][number];
export type Product = Dataset["products"][number];
export type SeriesRow = Dataset["series"][number];
export type Anomaly = Market["kpis"]["anomalies"][number];
export type Status = z.infer<typeof statusSchema>;
/** A month in `YYYY-MM` form. */
export type Period = z.infer<typeof periodSchema>;
