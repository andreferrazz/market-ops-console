import type { Period } from "@/lib/data/schema";
import { kpisAt, type DatasetIndex, type Kpis, type Scope } from "@/lib/data/selectors";
import { formatPeriod } from "@/lib/format";
import { pathForScope, scopeFromPath, scopeLabel } from "@/lib/url/scope";
import type { Citation } from "./events";

/**
 * A citation checked against the dataset. Everything shown for a source (its
 * name, its figures, where its link goes) is read from the data, not from what
 * the model said about it.
 */
export interface Source {
  number: number;
  /** Names to look for in the answer text, e.g. "Germany". */
  name: string;
  label: string;
  period: Period;
  scope: Scope;
  /** Dashboard address showing this entity at this period. */
  path: string;
  kpis: Kpis;
}

export interface ResolvedCitations {
  sources: Source[];
  /** Citations that point at nothing in the dataset. Shown, never hidden. */
  unresolved: number;
}

function scopeOf(index: DatasetIndex, citation: Citation): Scope | null {
  const { marketId, productId, regionId } = citation;
  if (marketId) {
    const region = index.marketsById.get(marketId)?.regionId;
    if (!region) return null;
    return scopeFromPath(index, productId ? [region, marketId, productId] : [region, marketId]);
  }
  if (productId) return null; // a product is only meaningful inside a market here
  return regionId ? scopeFromPath(index, [regionId]) : { level: "portfolio" };
}

export function resolveCitations(
  index: DatasetIndex,
  citations: readonly Citation[],
): ResolvedCitations {
  const { latestPeriod } = index.dataset.meta;
  const sources: Source[] = [];
  let unresolved = 0;
  for (const citation of citations) {
    const scope = scopeOf(index, citation);
    const period = citation.period ?? latestPeriod;
    if (!scope || !index.periodIndex.has(period)) {
      unresolved += 1;
      continue;
    }
    const name = scopeLabel(index, scope);
    const market =
      scope.level === "product" ? index.marketsById.get(scope.marketId)?.name : undefined;
    sources.push({
      number: sources.length + 1,
      name,
      label: `${market ? `${name} in ${market}` : name} · ${formatPeriod(period)}`,
      period,
      scope,
      path: pathForScope(index, scope),
      kpis: kpisAt(index, scope, period),
    });
  }
  return { sources, unresolved };
}

export type Segment = string | { text: string; numbers: number[] };

/**
 * Splits answer text so the first mention of each cited name can carry its
 * source numbers. The fixtures cite per answer, not per sentence, so this is
 * how a claim gets tied to its evidence. Output is plain strings and numbers:
 * nothing from the model is ever treated as markup.
 */
export function linkMentions(text: string, sources: readonly Source[]): Segment[] {
  const byName = new Map<string, number[]>();
  for (const source of sources) {
    byName.set(source.name, [...(byName.get(source.name) ?? []), source.number]);
  }
  if (byName.size === 0) return [text];

  const names = [...byName.keys()].sort((a, b) => b.length - a.length);
  const pattern = new RegExp(
    `\\b(${names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})\\b`,
    "g",
  );
  const segments: Segment[] = [];
  const seen = new Set<string>();
  let cursor = 0;
  for (const match of text.matchAll(pattern)) {
    const name = match[0];
    if (seen.has(name)) continue;
    seen.add(name);
    const end = match.index + name.length;
    segments.push(text.slice(cursor, end), { text: name, numbers: byName.get(name) ?? [] });
    cursor = end;
  }
  segments.push(text.slice(cursor));
  return segments.filter((s) => s !== "");
}
