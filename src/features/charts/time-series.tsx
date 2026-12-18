"use client";

import { AxisBottom, AxisLeft } from "@visx/axis";
import { scaleLinear, scalePoint } from "@visx/scale";
import { LinePath } from "@visx/shape";
import { useState, type KeyboardEvent, type MouseEvent } from "react";
import { ChartPanel, DataTable } from "@/components/chart-panel";
import type { Anomaly, Period } from "@/lib/data/schema";
import { seriesFor, toKpis, type PeriodPoint, type Scope } from "@/lib/data/selectors";
import { useDatasetIndex } from "@/lib/data/use-dataset";
import { formatCurrency, formatPercent, formatPeriod } from "@/lib/format";
import { useWidth } from "@/lib/use-width";

const HEIGHT = 260;
const MARGIN = { top: 16, right: 24, bottom: 28, left: 60 };

const SERIES = [
  { key: "actual", label: "Actual", stroke: "var(--color-ink)", width: 2.25, dash: undefined },
  { key: "forecast", label: "Forecast", stroke: "var(--color-above)", width: 1.75, dash: "5 4" },
  {
    key: "priorYear",
    label: "Prior year",
    stroke: "var(--color-muted)",
    width: 1.25,
    dash: "1.5 3.5",
  },
] as const;

function Chart({
  width,
  points,
  anomalies,
  selected,
  currency,
  onSelect,
}: {
  width: number;
  points: PeriodPoint[];
  anomalies: readonly Anomaly[];
  selected: Period;
  currency: string;
  onSelect: (period: Period) => void;
}) {
  const selectedIndex = Math.max(
    0,
    points.findIndex((p) => p.period === selected),
  );
  // The month under the pointer or the keyboard cursor; falls back to the selected one.
  const [cursor, setCursor] = useState<number | null>(null);
  const active = cursor ?? selectedIndex;
  const point = points[active] ?? points[0];
  if (!point) return null;

  const values = points.flatMap((p) => [p.actual, p.forecast, p.priorYear]);
  const x = scalePoint<Period>({
    domain: points.map((p) => p.period),
    range: [MARGIN.left, Math.max(width, 320) - MARGIN.right],
  });
  const y = scaleLinear<number>({
    domain: [Math.min(...values) * 0.94, Math.max(...values) * 1.03],
    range: [HEIGHT - MARGIN.bottom, MARGIN.top],
    nice: true,
  });
  const xOf = (p: PeriodPoint) => x(p.period) ?? 0;
  const anomalyAt = new Map(anomalies.map((a) => [a.period, a]));

  const kpis = toKpis(point);
  const note = anomalyAt.get(point.period)?.note;
  const readout =
    `${formatPeriod(point.period, "full")}: actual ${formatCurrency(point.actual, currency)}, ` +
    `forecast ${formatCurrency(point.forecast, currency)} (${formatPercent(kpis.attainmentPct)}), ` +
    `prior year ${formatCurrency(point.priorYear, currency)} (${formatPercent(kpis.growthPct, { signed: true })})` +
    (note ? `. ${note}` : "");

  const onKeyDown = (event: KeyboardEvent) => {
    const last = points.length - 1;
    const next =
      { ArrowLeft: active - 1, ArrowRight: active + 1, Home: 0, End: last }[event.key] ?? null;
    if (next !== null) {
      event.preventDefault();
      setCursor(Math.min(last, Math.max(0, next)));
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onSelect(point.period);
    }
  };
  const indexAt = (event: MouseEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const step = x.step() || 1;
    const i = Math.round((event.clientX - box.left - MARGIN.left) / step);
    return Math.min(points.length - 1, Math.max(0, i));
  };

  return (
    <div className="flex flex-col gap-1 pt-2 pb-3">
      {/* A slider over the months: arrows move, Enter makes that month the dashboard's period. */}
      <div
        role="slider"
        tabIndex={0}
        aria-label="Month. Arrow keys move through months, Enter selects one"
        aria-valuemin={0}
        aria-valuemax={points.length - 1}
        aria-valuenow={active}
        aria-valuetext={readout}
        onKeyDown={onKeyDown}
        onBlur={() => setCursor(null)}
        className="rounded-md"
      >
        <svg
          width="100%"
          height={HEIGHT}
          aria-hidden="true"
          className="cursor-pointer touch-pan-y"
          onPointerMove={(event) => setCursor(indexAt(event))}
          onPointerLeave={() => setCursor(null)}
          onClick={(event) => onSelect(points[indexAt(event)]?.period ?? selected)}
        >
          <AxisLeft
            scale={y}
            left={MARGIN.left}
            numTicks={4}
            hideAxisLine
            hideTicks
            tickFormat={(v) => formatCurrency(Number(v), currency)}
            tickLabelProps={{
              fill: "var(--color-muted)",
              fontSize: 11,
              textAnchor: "end",
              dx: -4,
              dy: 4,
            }}
          />
          {y.ticks(4).map((tick) => (
            <line
              key={tick}
              x1={MARGIN.left}
              x2={Math.max(width, 320) - MARGIN.right}
              y1={y(tick)}
              y2={y(tick)}
              stroke="var(--color-line)"
            />
          ))}
          <AxisBottom
            scale={x}
            top={HEIGHT - MARGIN.bottom}
            stroke="var(--color-line-strong)"
            hideTicks
            tickValues={points
              .filter((_, i) => i % (width < 560 ? 6 : 3) === 0)
              .map((p) => p.period)}
            tickFormat={(p) => formatPeriod(p)}
            tickLabelProps={{ fill: "var(--color-muted)", fontSize: 11, textAnchor: "middle" }}
          />
          {/* Selected month */}
          <rect
            x={(x(selected) ?? 0) - 9}
            y={MARGIN.top}
            width={18}
            height={HEIGHT - MARGIN.top - MARGIN.bottom}
            fill="var(--color-ground)"
            rx="3"
          />
          {[...SERIES].reverse().map((s) => (
            <LinePath
              key={s.key}
              data={points}
              x={xOf}
              y={(p) => y(p[s.key])}
              stroke={s.stroke}
              strokeWidth={s.width}
              strokeDasharray={s.dash}
              strokeLinejoin="round"
            />
          ))}
          {/* Anomalies flagged in the data: a diamond on the actual line */}
          {points.map((p) =>
            anomalyAt.has(p.period) ? (
              <path
                key={p.period}
                transform={`translate(${xOf(p)} ${y(p.actual)})`}
                d="M0-7L7 0L0 7L-7 0Z"
                fill="var(--color-surface)"
                stroke="var(--color-below)"
                strokeWidth="2"
              />
            ) : null,
          )}
          <line
            x1={xOf(point)}
            x2={xOf(point)}
            y1={MARGIN.top}
            y2={HEIGHT - MARGIN.bottom}
            stroke="var(--color-ink)"
            strokeWidth="1"
          />
          <circle
            cx={xOf(point)}
            cy={y(point.forecast)}
            r="3.5"
            fill="var(--color-surface)"
            stroke="var(--color-above)"
            strokeWidth="1.75"
          />
          <circle cx={xOf(point)} cy={y(point.actual)} r="4" fill="var(--color-ink)" />
        </svg>
      </div>
      <ul className="text-ink-soft flex flex-wrap gap-x-4 gap-y-1 px-4 text-xs">
        {SERIES.map((s) => (
          <li key={s.key} className="flex items-center gap-1.5">
            <svg width="22" height="8" aria-hidden="true">
              <line
                x1="0"
                x2="22"
                y1="4"
                y2="4"
                stroke={s.stroke}
                strokeWidth={s.width}
                strokeDasharray={s.dash}
              />
            </svg>
            {s.label}
          </li>
        ))}
        {anomalies.length > 0 && (
          <li className="flex items-center gap-1.5">
            <svg width="12" height="12" viewBox="-8 -8 16 16" aria-hidden="true">
              <path
                d="M0-6L6 0L0 6L-6 0Z"
                fill="var(--color-surface)"
                stroke="var(--color-below)"
                strokeWidth="2"
              />
            </svg>
            Flagged anomaly
          </li>
        )}
      </ul>
      <p className="bg-ground mx-3 rounded-md px-2.5 py-1.5 text-[13px] tabular-nums">{readout}</p>
    </div>
  );
}

/** Revenue against forecast and the prior year, month by month. */
export function TimeSeries({
  scope,
  period,
  onSelectPeriod,
}: {
  scope: Scope;
  period: Period;
  onSelectPeriod: (period: Period) => void;
}) {
  const index = useDatasetIndex();
  const { currency } = index.dataset.meta;
  const points = seriesFor(index, scope);
  const anomalies =
    scope.level === "market" ? (index.marketsById.get(scope.marketId)?.kpis.anomalies ?? []) : [];
  const money = (v: number) => formatCurrency(v, currency, { compact: false });
  const [ref, width] = useWidth<HTMLDivElement>(720);

  return (
    <ChartPanel
      title="Revenue over time"
      note="Click a month, or use the arrow keys and Enter, to move the dashboard to it"
      chart={
        <div ref={ref}>
          <Chart
            width={width}
            points={points}
            anomalies={anomalies}
            selected={period}
            currency={currency}
            onSelect={onSelectPeriod}
          />
        </div>
      }
      table={
        <DataTable
          caption="Revenue by month: actual, forecast and prior year"
          columns={["Month", "Actual", "Forecast", "Attainment", "Prior year", "Growth"]}
          rows={[...points].reverse().map((p) => {
            const k = toKpis(p);
            return [
              formatPeriod(p.period),
              money(p.actual),
              money(p.forecast),
              formatPercent(k.attainmentPct),
              money(p.priorYear),
              formatPercent(k.growthPct, { signed: true }),
            ];
          })}
        />
      }
    />
  );
}
