"use client";

import { useSuspenseQuery } from "@tanstack/react-query";
import { METRIC_LABEL, OPERATOR_LABEL, type Condition } from "@/lib/alerts/schema";
import { useDatasetIndex } from "@/lib/data/use-dataset";
import { alertsQuery, type ListedRule } from "./alerts-api";

function describe(condition: Condition): string {
  const measure = METRIC_LABEL[condition.metric].replace(/ \(.*\)$/, "").toLowerCase();
  const unit = condition.metric === "revenue" ? "" : "%";
  const value = `${condition.value}${unit}`;
  return condition.operator === "between"
    ? `${measure} is between ${value} and ${condition.valueTo}${unit}`
    : `${measure} ${OPERATOR_LABEL[condition.operator]} ${value}`;
}

export function RuleList() {
  const index = useDatasetIndex();
  const { data } = useSuspenseQuery(alertsQuery);
  const rules: ListedRule[] = data;
  const scopeName = (rule: ListedRule) =>
    rule.scopeType === "portfolio"
      ? "Whole portfolio"
      : rule.scopeType === "region"
        ? index.dataset.regions.find((r) => r.id === rule.scopeId)?.name
        : index.marketsById.get(rule.scopeId)?.name;

  return (
    <section aria-labelledby="rules-heading" className="flex flex-col gap-2">
      <h2 id="rules-heading" className="font-display text-[17px] font-semibold">
        Saved rules
      </h2>
      {rules.length === 0 ? (
        <p className="border-line bg-surface text-muted rounded-(--radius-card) border p-5">
          No rules yet. Rules you save appear here.
        </p>
      ) : (
        <ul className="border-line bg-surface rounded-(--radius-card) border">
          {rules.map((rule) => (
            <li
              key={rule.id}
              aria-busy={rule.pending}
              className={`border-line flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b px-4 py-3 last:border-b-0 ${rule.pending ? "opacity-60" : ""}`}
            >
              <span className="font-semibold">{rule.name}</span>
              <span className="border-line-strong rounded-full border px-2 text-xs font-medium capitalize">
                {rule.severity}
              </span>
              {rule.pending && <span className="text-muted text-xs font-medium">Saving…</span>}
              <span className="text-ink-soft basis-full text-[13px]">
                {scopeName(rule) ?? "Unknown scope"}:{" "}
                {rule.conditions.map(describe).join(rule.match === "all" ? " and " : " or ")} →{" "}
                {rule.recipient}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
