"use client";

import Link from "next/link";
import { useState } from "react";
import { ChartPanel, DataTable, Legend } from "@/components/chart-panel";
import { STATUS_LABEL } from "@/components/status-chip";
import world from "@/data/world-map.json";
import { marketFigures } from "@/lib/data/insights";
import type { Period } from "@/lib/data/schema";
import type { Scope } from "@/lib/data/selectors";
import { useDatasetIndex } from "@/lib/data/use-dataset";
import { formatPeriod } from "@/lib/format";
import { colorScale, KPI, MAP_KPIS, type MapKpi } from "@/lib/kpi";

/** world-atlas keys countries by ISO 3166 numeric code; the dataset uses alpha-3. */
const NUMERIC: Record<string, string> = {
  USA: "840",
  CAN: "124",
  DEU: "276",
  GBR: "826",
  FRA: "250",
  ITA: "380",
  ESP: "724",
  JPN: "392",
  CHN: "156",
  IND: "356",
  AUS: "036",
  BRA: "076",
  MEX: "484",
};

const shapes = new Map(world.countries.map((c) => [c.id, c]));

/** The whole world for the portfolio; the region's markets, with room around them, otherwise. */
function frameFor(boxes: number[][], whole: boolean) {
  if (whole || boxes.length === 0) return { x: 0, y: 0, w: world.width, h: world.height };
  const x0 = Math.min(...boxes.map((b) => b[0] ?? 0));
  const y0 = Math.min(...boxes.map((b) => b[1] ?? 0));
  const x1 = Math.max(...boxes.map((b) => b[2] ?? 0));
  const y1 = Math.max(...boxes.map((b) => b[3] ?? 0));
  // Keep the world's aspect ratio so the panel does not change height.
  const ratio = world.width / world.height;
  const w = Math.max((x1 - x0) * 1.5, (y1 - y0) * 1.5 * ratio, 160);
  const h = w / ratio;
  return { x: (x0 + x1) / 2 - w / 2, y: (y0 + y1) / 2 - h / 2, w, h };
}

export function MarketMap({
  scope,
  period,
  kpi,
  onKpiChange,
  hrefFor,
}: {
  scope: Scope;
  period: Period;
  kpi: MapKpi;
  onKpiChange: (kpi: MapKpi) => void;
  hrefFor: (scope: Scope) => string;
}) {
  const index = useDatasetIndex();
  const { currency, latestPeriod } = index.dataset.meta;
  const meta = KPI[kpi];
  const all = marketFigures(index, { level: "portfolio" }, period);
  const inScope = new Set(marketFigures(index, scope, period).map((f) => f.market.id));
  const scale = colorScale(kpi, all.map(meta.valueOf), currency);
  const [hovered, setHovered] = useState<string | null>(null);

  const markets = all.flatMap((figures) => {
    const shape = shapes.get(NUMERIC[figures.market.iso3] ?? "");
    return shape ? [{ figures, shape, value: meta.valueOf(figures) }] : [];
  });
  const marketShapeIds = new Set(markets.map((m) => m.shape.id));
  const frame = frameFor(
    markets.filter((m) => inScope.has(m.figures.market.id)).map((m) => m.shape.box),
    scope.level === "portfolio",
  );
  // Status marks shrink more slowly than the map zooms, so they stay readable.
  const markScale = (frame.w / world.width) ** 0.75;
  const describe = (m: (typeof markets)[number]) =>
    `${m.figures.market.name}: ${meta.describe(m.value, currency)}, ${STATUS_LABEL[m.figures.market.kpis.status].toLowerCase()}`;
  const focus = markets.find((m) => m.figures.market.id === hovered);
  const statusNote =
    kpi === "share" && period !== latestPeriod
      ? ` Share is as of ${formatPeriod(latestPeriod)}.`
      : "";

  return (
    <ChartPanel
      title={`${meta.label} by market`}
      note={`${formatPeriod(period, "full")}. Select a country to open it.${statusNote}`}
      controls={
        <label className="flex items-center gap-2 text-[13px]">
          <span className="text-muted text-xs font-semibold tracking-wider uppercase">
            Colour by
          </span>
          <select
            value={kpi}
            onChange={(event) => onKpiChange(event.target.value as MapKpi)}
            className="border-line-strong bg-surface h-8 rounded-(--radius-control) border px-2 font-medium"
          >
            {MAP_KPIS.map((option) => (
              <option key={option} value={option}>
                {KPI[option].label}
              </option>
            ))}
          </select>
        </label>
      }
      chart={
        <div className="flex flex-col gap-2 p-3">
          <svg
            viewBox={`${frame.x} ${frame.y} ${frame.w} ${frame.h}`}
            role="group"
            aria-label={`Map of markets coloured by ${meta.label.toLowerCase()}`}
            className="max-h-[400px] w-full"
          >
            <g aria-hidden="true">
              {world.countries.map((country) =>
                marketShapeIds.has(country.id) ? null : (
                  <path
                    key={country.id}
                    d={country.d}
                    fill="var(--color-land)"
                    stroke="var(--color-surface)"
                    strokeWidth="0.5"
                    vectorEffect="non-scaling-stroke"
                  />
                ),
              )}
            </g>
            {markets.map((m) => {
              const { market } = m.figures;
              const [cx = 0, cy = 0] = m.shape.center;
              const status = market.kpis.status;
              const dimmed = !inScope.has(market.id);
              return (
                <Link
                  key={market.id}
                  href={hrefFor({ level: "market", marketId: market.id })}
                  aria-label={describe(m)}
                  className="map-market"
                  onPointerEnter={() => setHovered(market.id)}
                  onPointerLeave={() => setHovered(null)}
                  onFocus={() => setHovered(market.id)}
                  onBlur={() => setHovered(null)}
                >
                  <path
                    d={m.shape.d}
                    fill={scale.swatch(m.value).color}
                    opacity={dimmed ? 0.35 : 1}
                    stroke="var(--color-ink-soft)"
                    strokeWidth="0.75"
                    vectorEffect="non-scaling-stroke"
                  />
                  {/* Status by shape, so it survives without colour: triangle at risk, square off track */}
                  {status !== "on_track" && !dimmed && (
                    <g
                      transform={`translate(${cx} ${cy}) scale(${markScale})`}
                      pointerEvents="none"
                    >
                      <path
                        d={
                          status === "at_risk" ? "M0-4.5L4.5 3.5H-4.5Z" : "M-3.5-3.5H3.5V3.5H-3.5Z"
                        }
                        fill="var(--color-ink)"
                        stroke="var(--color-surface)"
                        strokeWidth="1.25"
                        vectorEffect="non-scaling-stroke"
                      />
                    </g>
                  )}
                </Link>
              );
            })}
          </svg>
          <p className="bg-ground min-h-8 rounded-md px-2.5 py-1.5 text-[13px]">
            {focus ? describe(focus) : "Point at or tab to a country to read its figure."}
          </p>
          <Legend
            items={[
              ...scale.legend.map((entry) => ({ color: entry.swatch.color, label: entry.label })),
            ]}
          />
          <p className="text-muted flex flex-wrap gap-x-3 text-xs">
            <span>▲ at risk</span>
            <span>■ off track</span>
            <span>Grey: not a market</span>
          </p>
        </div>
      }
      table={
        <DataTable
          caption={`${meta.label} by market, ${formatPeriod(period, "full")}`}
          columns={["Market", meta.label, "Status"]}
          rows={[...markets]
            .filter((m) => inScope.has(m.figures.market.id))
            .sort((a, b) => a.value - b.value)
            .map((m) => [
              <Link
                key="l"
                href={hrefFor({ level: "market", marketId: m.figures.market.id })}
                className="text-above underline"
              >
                {m.figures.market.name}
              </Link>,
              meta.format(m.value, currency),
              STATUS_LABEL[m.figures.market.kpis.status],
            ])}
        />
      }
    />
  );
}
