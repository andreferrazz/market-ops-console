"use client";

import { useId, useState, type ReactNode } from "react";

/**
 * The frame every chart sits in. Each chart comes with the same numbers as a
 * table, one click away, so no reading of the data depends on seeing a picture.
 */
export function ChartPanel({
  title,
  note,
  controls,
  chart,
  table,
}: {
  title: string;
  note?: string;
  controls?: ReactNode;
  chart: ReactNode;
  /** The same data as rows and columns. Omit when the chart already is a table. */
  table?: ReactNode;
}) {
  const id = useId();
  const [showTable, setShowTable] = useState(false);
  return (
    <section
      aria-labelledby={id}
      className="border-line bg-surface flex min-w-0 flex-col rounded-(--radius-card) border"
    >
      <div className="border-line flex flex-wrap items-center gap-x-3 gap-y-2 border-b px-4 py-2.5">
        <div className="min-w-0 flex-1">
          <h2 id={id} className="font-display text-[15px] font-semibold">
            {title}
          </h2>
          {note && <p className="text-muted text-xs">{note}</p>}
        </div>
        {controls}
        {table && (
          <button
            type="button"
            aria-pressed={showTable}
            onClick={() => setShowTable((on) => !on)}
            className={`border-line-strong min-h-8 rounded-(--radius-control) border px-2.5 text-[13px] font-medium ${showTable ? "bg-ink text-surface" : "bg-surface"}`}
          >
            Show as table
          </button>
        )}
      </div>
      {showTable ? <div className="overflow-x-auto">{table}</div> : chart}
    </section>
  );
}

/** A plain data table for the "show as table" side of a chart. */
export function DataTable({
  caption,
  columns,
  rows,
}: {
  caption: string;
  columns: readonly string[];
  rows: readonly (readonly ReactNode[])[];
}) {
  return (
    <table className="w-full border-separate border-spacing-0 text-[13px] tabular-nums">
      <caption className="sr-only">{caption}</caption>
      <thead>
        <tr>
          {columns.map((column, i) => (
            <th
              key={column}
              scope="col"
              className={`bg-ground text-ink-soft border-line border-b px-3 py-1.5 text-xs font-semibold ${i ? "text-right" : "text-left"}`}
            >
              {column}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, r) => (
          <tr key={r}>
            {row.map((cell, i) =>
              i === 0 ? (
                <th
                  key={i}
                  scope="row"
                  className="border-line border-b px-3 py-1.5 text-left font-semibold"
                >
                  {cell}
                </th>
              ) : (
                <td key={i} className="border-line border-b px-3 py-1.5 text-right">
                  {cell}
                </td>
              ),
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Colour key. Every colour is paired with the range it stands for. */
export function Legend({ items }: { items: readonly { color: string; label: string }[] }) {
  return (
    <ul className="text-ink-soft flex flex-wrap gap-x-3 gap-y-1 text-xs">
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="border-line-strong size-3 rounded-[2px] border"
            style={{ background: item.color }}
          />
          {item.label}
        </li>
      ))}
    </ul>
  );
}
