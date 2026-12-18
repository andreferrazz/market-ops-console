import type { MarketFigures } from "@/lib/data/insights";
import { formatCurrency, formatPercent } from "@/lib/format";

/** The measures a map or heat table can be coloured by. */
export const MAP_KPIS = ["attainment", "growth", "share", "revenue"] as const;
export type MapKpi = (typeof MAP_KPIS)[number];

export interface Swatch {
  /** A CSS colour (a design token). */
  color: string;
  /** True when text on top needs to be light. */
  onDark: boolean;
}

interface KpiMeta {
  label: string;
  /** How the value reads in a sentence: "92.2% of forecast". */
  describe: (value: number, currency: string) => string;
  format: (value: number, currency: string) => string;
  valueOf: (figures: MarketFigures) => number;
  /** Diverging measures have a meaningful midpoint; sequential ones only a size. */
  scale: { type: "diverging"; center: number; breaks: readonly number[] } | { type: "sequential" };
}

export const KPI: Record<MapKpi, KpiMeta> = {
  attainment: {
    label: "Forecast attainment",
    describe: (v) => `${formatPercent(v)} of forecast`,
    format: (v) => formatPercent(v),
    valueOf: (f) => f.kpis.attainmentPct,
    scale: { type: "diverging", center: 100, breaks: [-6, -3, -1, 1, 3, 6] },
  },
  growth: {
    label: "Growth on prior year",
    describe: (v) => `${formatPercent(v, { signed: true })} on prior year`,
    format: (v) => formatPercent(v, { signed: true }),
    valueOf: (f) => f.kpis.growthPct,
    scale: { type: "diverging", center: 0, breaks: [-6, -3, -1, 1, 5, 10] },
  },
  share: {
    label: "Market share",
    describe: (v) => `${formatPercent(v)} market share`,
    format: (v) => formatPercent(v),
    valueOf: (f) => f.market.kpis.sharePct,
    scale: { type: "sequential" },
  },
  revenue: {
    label: "Revenue",
    describe: (v, currency) => `${formatCurrency(v, currency)} revenue`,
    format: (v, currency) => formatCurrency(v, currency),
    valueOf: (f) => f.kpis.actual,
    scale: { type: "sequential" },
  },
};

const DIVERGING: Swatch[] = [1, 2, 3, 4, 5, 6, 7].map((step) => ({
  color: `var(--color-heat-${step})`,
  onDark: step === 1 || step === 7,
}));
const SEQUENTIAL: Swatch[] = [1, 2, 3, 4, 5].map((step) => ({
  color: `var(--color-seq-${step})`,
  onDark: step >= 4,
}));

export interface ColorScale {
  swatch: (value: number) => Swatch;
  /** One entry per colour, lowest first, with the range it covers. */
  legend: { swatch: Swatch; label: string }[];
}

/** Colour steps for a measure. `values` sets the range of a sequential scale. */
export function colorScale(kpi: MapKpi, values: readonly number[], currency: string): ColorScale {
  const meta = KPI[kpi];
  if (meta.scale.type === "diverging") {
    const { center, breaks } = meta.scale;
    const at = (b: number) => meta.format(center + b, currency);
    return {
      swatch: (value) => {
        const step = breaks.findIndex((b) => value - center < b);
        return DIVERGING[step === -1 ? breaks.length : step] ?? DIVERGING[3]!;
      },
      legend: DIVERGING.map((swatch, i) => ({
        swatch,
        label:
          i === 0
            ? `below ${at(breaks[0] ?? 0)}`
            : i === breaks.length
              ? `${at(breaks[i - 1] ?? 0)} or more`
              : `${at(breaks[i - 1] ?? 0)} to ${at(breaks[i] ?? 0)}`,
      })),
    };
  }
  const min = Math.min(...values);
  const size = (Math.max(...values) - min) / SEQUENTIAL.length || 1;
  return {
    swatch: (value) =>
      SEQUENTIAL[Math.min(SEQUENTIAL.length - 1, Math.max(0, Math.floor((value - min) / size)))]!,
    legend: SEQUENTIAL.map((swatch, i) => ({
      swatch,
      label: `${meta.format(min + size * i, currency)} to ${meta.format(min + size * (i + 1), currency)}`,
    })),
  };
}
