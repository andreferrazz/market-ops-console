"use client";

import { ChartPanel, DataTable } from "@/components/chart-panel";
import { marketFigures, type MarketFigures } from "@/lib/data/insights";
import type { Period } from "@/lib/data/schema";
import { useDatasetIndex } from "@/lib/data/use-dataset";
import { formatCurrency, formatNumber, formatPercent, formatPeriod } from "@/lib/format";

export const MAX_COMPARED = 3;

const AXES: {
  label: string;
  valueOf: (f: MarketFigures) => number;
  format: (v: number, currency: string) => string;
}[] = [
  { label: "Revenue", valueOf: (f) => f.kpis.actual, format: (v, c) => formatCurrency(v, c) },
  {
    label: "Growth",
    valueOf: (f) => f.kpis.growthPct,
    format: (v) => formatPercent(v, { signed: true }),
  },
  { label: "Attainment", valueOf: (f) => f.kpis.attainmentPct, format: (v) => formatPercent(v) },
  {
    label: "Market share",
    valueOf: (f) => f.market.kpis.sharePct,
    format: (v) => formatPercent(v),
  },
  { label: "Units", valueOf: (f) => f.kpis.units, format: (v) => formatNumber(v) },
];

/** Colour, dash and marker all differ, so the series survive greyscale. */
const STYLE = [
  { color: "var(--color-series-1)", dash: undefined, marker: "circle" },
  { color: "var(--color-series-2)", dash: "6 3", marker: "square" },
  { color: "var(--color-series-3)", dash: "2 3", marker: "triangle" },
] as const;

const SIZE = 300;
const CENTER = SIZE / 2;
const RADIUS = 96;

function Marker({
  kind,
  x,
  y,
  color,
}: {
  kind: (typeof STYLE)[number]["marker"];
  x: number;
  y: number;
  color: string;
}) {
  if (kind === "circle") return <circle cx={x} cy={y} r="4" fill={color} />;
  if (kind === "square") return <rect x={x - 3.5} y={y - 3.5} width="7" height="7" fill={color} />;
  return <path d={`M${x} ${y - 5}L${x + 4.5} ${y + 3.5}H${x - 4.5}Z`} fill={color} />;
}

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? (sorted[mid] ?? 0) : ((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2;
};

/**
 * Up to three markets across five measures. Each axis runs from the lowest
 * market to the highest, so the shape shows where a market sits in the field,
 * not absolute size. The dotted shape is the median market.
 */
export function Radar({
  marketIds,
  pinnedId,
  period,
  onChange,
}: {
  /** Markets on the chart, in series order. */
  marketIds: readonly string[];
  /** The market being viewed: always shown, cannot be removed. */
  pinnedId?: string;
  period: Period;
  onChange: (marketIds: string[]) => void;
}) {
  const index = useDatasetIndex();
  const { currency } = index.dataset.meta;
  const all = marketFigures(index, { level: "portfolio" }, period);
  const shown = marketIds
    .flatMap((id) => all.find((f) => f.market.id === id) ?? [])
    .slice(0, MAX_COMPARED);

  const ranges = AXES.map((axis) => {
    const values = all.map(axis.valueOf);
    return { min: Math.min(...values), max: Math.max(...values), median: median(values) };
  });
  // 0.12 keeps the lowest market off the dead centre, where a shape collapses.
  const reach = (value: number, i: number) => {
    const range = ranges[i];
    if (!range) return 0;
    return 0.12 + 0.88 * ((value - range.min) / (range.max - range.min || 1));
  };
  const at = (i: number, r: number): [number, number] => {
    const angle = (Math.PI * 2 * i) / AXES.length - Math.PI / 2;
    return [CENTER + Math.cos(angle) * RADIUS * r, CENTER + Math.sin(angle) * RADIUS * r];
  };
  const ring = (r: number) => AXES.map((_, i) => at(i, r).join(",")).join(" ");
  const shape = (values: number[]) => values.map((v, i) => at(i, reach(v, i)));

  const toggle = (id: string) =>
    onChange(marketIds.includes(id) ? marketIds.filter((m) => m !== id) : [...marketIds, id]);
  const full = shown.length >= MAX_COMPARED;

  return (
    <ChartPanel
      title="Compare markets"
      note={`${formatPeriod(period, "full")}. Each axis runs from the lowest market to the highest.`}
      chart={
        <div className="flex flex-wrap items-start gap-x-4 gap-y-2 p-3">
          <svg
            viewBox={`0 0 ${SIZE} ${SIZE}`}
            role="img"
            aria-label={
              shown.length
                ? `Radar chart comparing ${shown.map((f) => f.market.name).join(", ")} with the median market. The table view has the figures.`
                : "Radar chart of the median market. Pick markets to compare."
            }
            className="h-auto w-full max-w-[340px] flex-1 basis-64"
          >
            {[0.25, 0.5, 0.75, 1].map((r) => (
              <polygon key={r} points={ring(r)} fill="none" stroke="var(--color-line)" />
            ))}
            {AXES.map((axis, i) => {
              const [x, y] = at(i, 1);
              const [lx, ly] = at(i, 1.2);
              return (
                <g key={axis.label}>
                  <line x1={CENTER} y1={CENTER} x2={x} y2={y} stroke="var(--color-line)" />
                  <text
                    x={lx}
                    y={ly}
                    textAnchor={
                      Math.abs(lx - CENTER) < 8 ? "middle" : lx > CENTER ? "start" : "end"
                    }
                    dominantBaseline="middle"
                    fontSize="11"
                    fill="var(--color-ink-soft)"
                    fontWeight="600"
                  >
                    {axis.label}
                  </text>
                </g>
              );
            })}
            <polygon
              points={shape(ranges.map((r) => r.median))
                .map((p) => p.join(","))
                .join(" ")}
              fill="var(--color-ground)"
              fillOpacity="0.7"
              stroke="var(--color-muted)"
              strokeDasharray="1 3"
              strokeLinecap="round"
            />
            {shown.map((figures, s) => {
              const style = STYLE[s] ?? STYLE[0];
              const points = shape(AXES.map((axis) => axis.valueOf(figures)));
              return (
                <g key={figures.market.id}>
                  <polygon
                    points={points.map((p) => p.join(",")).join(" ")}
                    fill={style.color}
                    fillOpacity="0.06"
                    stroke={style.color}
                    strokeWidth="2"
                    strokeDasharray={style.dash}
                    strokeLinejoin="round"
                  />
                  {points.map(([x, y], i) => (
                    <Marker key={i} kind={style.marker} x={x} y={y} color={style.color} />
                  ))}
                </g>
              );
            })}
          </svg>
          <div className="flex flex-1 basis-48 flex-col gap-2">
            <ul className="flex flex-col gap-1 text-[13px]">
              {shown.map((figures, s) => {
                const style = STYLE[s] ?? STYLE[0];
                return (
                  <li key={figures.market.id} className="flex items-center gap-2 font-semibold">
                    <svg width="30" height="12" aria-hidden="true">
                      <line
                        x1="0"
                        x2="30"
                        y1="6"
                        y2="6"
                        stroke={style.color}
                        strokeWidth="2"
                        strokeDasharray={style.dash}
                      />
                      <Marker kind={style.marker} x={15} y={6} color={style.color} />
                    </svg>
                    {figures.market.name}
                  </li>
                );
              })}
              <li className="text-ink-soft flex items-center gap-2">
                <svg width="30" height="12" aria-hidden="true">
                  <line
                    x1="0"
                    x2="30"
                    y1="6"
                    y2="6"
                    stroke="var(--color-muted)"
                    strokeDasharray="1 3"
                    strokeLinecap="round"
                  />
                </svg>
                Median market
              </li>
            </ul>
            <fieldset className="border-line rounded-(--radius-control) border px-2.5 pt-1 pb-2">
              <legend className="text-muted px-1 text-xs font-semibold tracking-wider uppercase">
                Markets to compare (up to {MAX_COMPARED})
              </legend>
              <div className="grid grid-cols-2 gap-x-3">
                {all.map(({ market }) => {
                  const checked = marketIds.includes(market.id);
                  const pinned = market.id === pinnedId;
                  return (
                    <label
                      key={market.id}
                      className="flex min-h-7 items-center gap-1.5 text-[13px]"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={pinned || (!checked && full)}
                        onChange={() => toggle(market.id)}
                      />
                      {market.name}
                    </label>
                  );
                })}
              </div>
            </fieldset>
          </div>
        </div>
      }
      table={
        <DataTable
          caption={`Compared markets, ${formatPeriod(period, "full")}`}
          columns={["Market", ...AXES.map((a) => a.label)]}
          rows={[
            ...shown.map((f) => [
              f.market.name,
              ...AXES.map((a) => a.format(a.valueOf(f), currency)),
            ]),
            ["Median market", ...AXES.map((a, i) => a.format(ranges[i]?.median ?? 0, currency))],
          ]}
        />
      }
    />
  );
}
