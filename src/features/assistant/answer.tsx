"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo } from "react";
import type { Confidence } from "@/lib/chat/events";
import { linkMentions, resolveCitations, type Source } from "@/lib/chat/sources";
import { useDatasetIndex } from "@/lib/data/use-dataset";
import { formatCurrency, formatPercent, formatPeriod } from "@/lib/format";
import { useChat, type Turn } from "./chat-provider";

/*
 * One answer, in whichever state it is in. Two visual languages are kept
 * apart on purpose: dashed violet is text the AI wrote; solid ink is a figure
 * read from the dataset. Model text is only ever rendered as text nodes.
 */

const CONFIDENCE: Record<Confidence, { label: string; bars: number }> = {
  high: { label: "High confidence", bars: 3 },
  medium: { label: "Medium confidence", bars: 2 },
  low: { label: "Low confidence", bars: 1 },
};

const button =
  "border-line-strong bg-surface inline-flex min-h-9 items-center rounded-(--radius-control) border px-3 text-[13px] font-medium";

function ConfidenceMeter({ level, tone }: { level: Confidence | null; tone: string }) {
  const { label, bars } = level
    ? CONFIDENCE[level]
    : { label: "Writing, confidence pending", bars: 0 };
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${tone}`}>
      <span aria-hidden="true" className="inline-flex gap-0.5">
        {[1, 2, 3].map((bar) => (
          <span
            key={bar}
            className={`h-3 w-[5px] rounded-[1px] border border-current ${bar <= bars ? "bg-current" : ""}`}
          />
        ))}
      </span>
      {label}
    </span>
  );
}

function SourceNumber({ number }: { number: number }) {
  return (
    <span className="bg-ai text-surface inline-block min-w-[18px] rounded px-1 text-center text-[11px] leading-[18px] font-bold">
      {number}
    </span>
  );
}

/** Keeps the audience view while pointing the dashboard at the cited entity and period. */
function useSourceHref(): (source: Source) => string {
  const current = useSearchParams();
  const index = useDatasetIndex();
  return (source) => {
    const next = new URLSearchParams(current);
    if (source.period === index.dataset.meta.latestPeriod) next.delete("period");
    else next.set("period", source.period);
    const query = next.toString();
    return source.path + (query ? `?${query}` : "");
  };
}

function AnswerText({
  text,
  sources,
  streaming,
}: {
  text: string;
  sources: Source[];
  streaming: boolean;
}) {
  const hrefFor = useSourceHref();
  const byNumber = new Map(sources.map((s) => [s.number, s]));
  return (
    <div className="flex flex-col gap-2 leading-relaxed">
      {text.split(/\n{2,}/).map((paragraph, p, all) => (
        <p key={p} className="whitespace-pre-line">
          {linkMentions(paragraph, sources).map((segment, i) =>
            typeof segment === "string" ? (
              segment
            ) : (
              <span key={i} className="whitespace-nowrap">
                {segment.numbers.map((number) => {
                  const source = byNumber.get(number);
                  return source ? (
                    <Link
                      key={number}
                      href={hrefFor(source)}
                      aria-label={`Source ${number}: ${source.label}`}
                      className="ml-1 align-[1px]"
                    >
                      <SourceNumber number={number} />
                    </Link>
                  ) : null;
                })}
              </span>
            ),
          )}
          {streaming && p === all.length - 1 && (
            <span
              aria-hidden="true"
              className="bg-ai ml-1 inline-block h-4 w-2 animate-pulse align-[-3px]"
            />
          )}
        </p>
      ))}
    </div>
  );
}

function SourceList({ sources, unresolved }: { sources: Source[]; unresolved: number }) {
  const index = useDatasetIndex();
  const hrefFor = useSourceHref();
  const { currency } = index.dataset.meta;
  if (sources.length === 0 && unresolved === 0) return null;
  return (
    <section
      aria-label="Sources"
      className="border-ink overflow-hidden rounded-(--radius-control) border"
    >
      <h3 className="bg-ink text-surface px-2.5 py-1.5 text-[11px] font-bold tracking-wider uppercase">
        Source data · check the claims
      </h3>
      <ul>
        {sources.map((source) => (
          <li key={source.number} className="border-line border-b last:border-b-0">
            <Link
              href={hrefFor(source)}
              className="hover:bg-ground flex items-baseline gap-2 px-2.5 py-2 text-[13px]"
            >
              <SourceNumber number={source.number} />
              <span>
                <span className="font-semibold underline">{source.label}</span>
                <span className="text-ink-soft block tabular-nums">
                  {formatCurrency(source.kpis.actual, currency)} ·{" "}
                  {formatPercent(source.kpis.attainmentPct)} of forecast ·{" "}
                  {formatPercent(source.kpis.growthPct, { signed: true })} on prior year
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {unresolved > 0 && (
        <p className="bg-below-soft text-below-strong px-2.5 py-2 text-[13px] font-medium">
          {unresolved} cited {unresolved === 1 ? "source is" : "sources are"} not in the dataset and
          could not be checked.
        </p>
      )}
    </section>
  );
}

export function Answer({ turn }: { turn: Turn }) {
  const index = useDatasetIndex();
  const { retry, discard } = useChat();
  const { sources, unresolved } = useMemo(
    () => resolveCitations(index, turn.result?.citations ?? []),
    [index, turn.result],
  );
  const { periods } = index.dataset.meta;
  const kind = turn.result?.kind;

  if (turn.status === "error") {
    return (
      <div
        role="alert"
        className="border-ink bg-surface flex flex-col gap-2.5 rounded-(--radius-card) border-2 p-3.5"
      >
        <p className="flex items-center gap-2 font-bold">
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
            <path
              d="M9 1.5l8 14.5H1z"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <path
              d="M9 7v4M9 13v.5"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </svg>
          The assistant didn&apos;t answer
        </p>
        <p>{turn.error}</p>
        <p className="text-muted text-[13px]">Your question is kept. Nothing was generated.</p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => retry(turn.id)}
            className={`${button} bg-ink! text-surface border-ink!`}
          >
            Try again
          </button>
          <button type="button" onClick={() => discard(turn.id)} className={button}>
            Dismiss
          </button>
        </div>
      </div>
    );
  }

  if (kind === "abstain") {
    return (
      <article
        aria-label="Assistant: no answer given"
        className="border-muted bg-surface flex flex-col gap-2.5 rounded-[2px_12px_12px_12px] border p-3.5"
      >
        <p className="flex items-center gap-2 font-bold">
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
            <circle cx="9" cy="9" r="8" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <path d="M3.5 3.5l11 11" stroke="currentColor" strokeWidth="1.5" />
          </svg>
          No answer given
        </p>
        <AnswerText text={turn.text} sources={[]} streaming={false} />
        <p className="bg-ground text-ink-soft rounded-md px-2.5 py-2 text-[13px]">
          Data on hand: {formatPeriod(periods[0] ?? "", "long")} to{" "}
          {formatPeriod(periods.at(-1) ?? "", "long")} · {index.dataset.markets.length} markets ·{" "}
          {index.dataset.products.length} products
        </p>
      </article>
    );
  }

  const streaming = turn.status === "streaming";
  const stopped = turn.status === "stopped";
  const lowConfidence = turn.result?.confidence === "low";
  const tone = lowConfidence ? "text-caution-strong" : "text-ink";

  return (
    <article
      aria-label="Assistant answer, AI-generated"
      aria-busy={streaming}
      className={`flex flex-col gap-3 rounded-[2px_12px_12px_12px] border border-dashed p-3.5 ${
        lowConfidence ? "border-caution-strong bg-caution-soft" : "border-ai-line bg-surface"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-ai text-[11px] font-bold tracking-wider uppercase">AI-generated</span>
        {stopped ? (
          <span className="text-ink-soft text-xs font-semibold">Stopped · partial, unchecked</span>
        ) : (
          <ConfidenceMeter
            level={turn.result?.confidence ?? null}
            tone={streaming ? "text-ink-soft" : tone}
          />
        )}
      </div>
      {lowConfidence && (
        <p className="text-caution-strong text-[13px] font-semibold">
          Treat this as directional. The assistant is not sure of it.
        </p>
      )}
      {turn.text ? (
        <AnswerText text={turn.text} sources={sources} streaming={streaming} />
      ) : (
        <p className="text-muted">Thinking…</p>
      )}
      {streaming && (
        <p className="text-muted text-xs">
          Sources and a confidence rating appear when the answer is complete. Nothing here is
          checked yet.
        </p>
      )}
      {turn.status === "done" && <SourceList sources={sources} unresolved={unresolved} />}
      {turn.status === "done" && sources.length === 0 && unresolved === 0 && (
        <p className="text-muted text-xs">
          This answer cites no data, so there is nothing to check it against.
        </p>
      )}
      {stopped && (
        <div className="flex gap-2">
          <button type="button" onClick={() => retry(turn.id)} className={button}>
            Ask again
          </button>
          <button type="button" onClick={() => discard(turn.id)} className={button}>
            Discard
          </button>
        </div>
      )}
    </article>
  );
}
