import { marketFigures, type MarketFigures } from "@/lib/data/insights";
import type { Period } from "@/lib/data/schema";
import type { DatasetIndex, Scope } from "@/lib/data/selectors";
import { rangeOf, type AlertRuleInput, type Condition, type Metric } from "./schema";

const VALUE: Record<Metric, (f: MarketFigures) => number> = {
  attainment: (f) => f.kpis.attainmentPct,
  growth: (f) => f.kpis.growthPct,
  revenue: (f) => f.kpis.actual,
  share: (f) => f.market.kpis.sharePct,
};

function holds(condition: Condition, figures: MarketFigures): boolean {
  const [low, high] = rangeOf(condition);
  const value = VALUE[condition.metric](figures);
  return value > low && value < high;
}

type RuleShape = Pick<AlertRuleInput, "scopeType" | "scopeId" | "match" | "conditions">;

function scopeOf(index: DatasetIndex, rule: RuleShape): Scope | null {
  if (rule.scopeType === "portfolio") return { level: "portfolio" };
  if (rule.scopeType === "region") {
    return index.dataset.regions.some((r) => r.id === rule.scopeId)
      ? { level: "region", regionId: rule.scopeId }
      : null;
  }
  return index.marketsById.has(rule.scopeId) ? { level: "market", marketId: rule.scopeId } : null;
}

/** The markets a rule would flag in a given month, and how many it looked at. */
export function evaluateRule(index: DatasetIndex, rule: RuleShape, period: Period) {
  const scope = scopeOf(index, rule);
  if (!scope) return null;
  const candidates = marketFigures(index, scope, period);
  const flagged = candidates.filter((figures) =>
    rule.match === "all"
      ? rule.conditions.every((c) => holds(c, figures))
      : rule.conditions.some((c) => holds(c, figures)),
  );
  return { flagged, checked: candidates.length };
}
