"use client";

import { useDatasetIndex } from "@/lib/data/use-dataset";
import { formatPeriod } from "@/lib/format";
import { useFilters, VIEWS, type View } from "./use-dashboard-state";

const VIEW_LABEL: Record<View, string> = {
  executive: "Executive",
  analyst: "Analyst",
};

export function PeriodPicker() {
  const index = useDatasetIndex();
  const { period, setFilters } = useFilters();
  return (
    <label className="flex items-center gap-2">
      <span className="text-muted text-xs font-semibold tracking-wider uppercase">Period</span>
      <select
        value={period}
        onChange={(event) => void setFilters({ period: event.target.value })}
        className="border-line-strong bg-surface h-9 rounded-(--radius-control) border px-2 font-medium"
      >
        {[...index.dataset.meta.periods].reverse().map((p) => (
          <option key={p} value={p}>
            {formatPeriod(p)}
          </option>
        ))}
      </select>
    </label>
  );
}

export function ViewToggle() {
  const { view, setFilters } = useFilters();
  return (
    <div
      role="group"
      aria-label="View"
      className="border-line-strong flex overflow-hidden rounded-(--radius-control) border"
    >
      {VIEWS.map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={view === option}
          onClick={() => void setFilters({ view: option })}
          className={`h-9 px-3.5 ${view === option ? "bg-ink text-surface font-semibold" : "bg-surface font-medium"}`}
        >
          {VIEW_LABEL[option]}
        </button>
      ))}
    </div>
  );
}

export function AssistantToggle() {
  const { assistant, setFilters } = useFilters();
  return (
    <button
      type="button"
      aria-pressed={assistant}
      onClick={() => void setFilters({ assistant: !assistant })}
      className={`border-ai-line h-9 rounded-(--radius-control) border px-3.5 font-medium ${assistant ? "bg-ai text-surface" : "bg-surface text-ai-ink"}`}
    >
      Assistant
    </button>
  );
}
