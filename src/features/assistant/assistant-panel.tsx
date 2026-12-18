"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useScope, useFilters } from "@/features/dashboard/use-dashboard-state";
import { useDatasetIndex } from "@/lib/data/use-dataset";
import { formatPeriod } from "@/lib/format";
import { trailFor } from "@/lib/url/scope";
import { Answer } from "./answer";
import { useChat, type Turn } from "./chat-provider";

const SUGGESTIONS = [
  "Which markets are at risk this quarter, and why?",
  "Why did Germany's revenue dip in March?",
  "Compare APAC and Europe on growth and forecast attainment",
  "What's driving the portfolio's forecast miss?",
];

/** What a screen reader hears: one line per state change, never token by token. */
function announcement(turn: Turn | undefined): string {
  if (!turn) return "";
  switch (turn.status) {
    case "streaming":
      return "The assistant is writing an answer.";
    case "stopped":
      return "Answer stopped. The partial answer is unchecked.";
    case "error":
      return "";
    case "done": {
      if (turn.result?.kind === "abstain") return `No answer given. ${turn.text}`;
      const count = turn.result?.citations.length ?? 0;
      return `Answer complete, ${turn.result?.confidence} confidence, ${count} sources. ${turn.text}`;
    }
  }
}

export function AssistantPanel() {
  const { turns, isStreaming, ask, stop } = useChat();
  const index = useDatasetIndex();
  const scope = useScope();
  const { period } = useFilters();
  const [draft, setDraft] = useState("");
  const log = useRef<HTMLDivElement>(null);
  const last = turns.at(-1);

  // Follow the answer as it grows, unless the reader has scrolled up to re-read.
  useEffect(() => {
    const el = log.current;
    if (el && el.scrollHeight - el.scrollTop - el.clientHeight < 120)
      el.scrollTop = el.scrollHeight;
  }, [last?.text, last?.status, turns.length]);

  // Stop, Try again and Dismiss remove themselves when pressed. Without this,
  // keyboard focus would fall back to the top of the page.
  const input = useRef<HTMLInputElement>(null);
  const focusInside = useRef(false);
  useEffect(() => {
    const active = document.activeElement;
    const lost =
      active === document.body || (active instanceof HTMLButtonElement && active.disabled);
    if (focusInside.current && lost) input.current?.focus();
  }, [isStreaming, turns.length]);

  // A question can be asked from the dashboard; bring the conversation into view.
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    if (turns.length > 0) panel.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [turns.length]);

  // Offer a question about what is on screen first.
  const viewed = scope.level === "portfolio" ? null : trailFor(index, scope).at(-1)?.label;
  const suggestions = viewed
    ? [`What should I know about ${viewed}?`, ...SUGGESTIONS.slice(0, 3)]
    : SUGGESTIONS;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (isStreaming || !draft.trim()) return;
    ask(draft);
    setDraft("");
  };

  return (
    <aside
      ref={panel}
      onFocus={() => (focusInside.current = true)}
      onBlur={(event) => {
        // relatedTarget is null when the focused element was removed: still "inside".
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) {
          focusInside.current = false;
        }
      }}
      aria-labelledby="assistant-heading"
      className="border-ai-line/40 bg-ai-soft relative flex w-full flex-col gap-3 border-t p-5 xl:w-[400px] xl:shrink-0 xl:border-t-0 xl:border-l"
    >
      <h2 id="assistant-heading" className="font-display text-[17px] font-semibold">
        Assistant
      </h2>
      <p className="border-ai-line text-ai-ink rounded-md border border-dashed px-2.5 py-2 text-xs">
        Dashed purple boxes are written by AI. Solid black boxes are figures read from source data.
        Follow a numbered source to check a claim.
      </p>
      <p className="border-line-strong bg-surface text-ink-soft self-start rounded-full border px-2.5 py-0.5 text-xs">
        Viewing:{" "}
        {trailFor(index, scope)
          .map((crumb) => crumb.label)
          .join(" / ")}{" "}
        · {formatPeriod(period)}
      </p>

      <div
        ref={log}
        className="relative flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto"
        tabIndex={turns.length ? 0 : -1}
        role="group"
        aria-label="Conversation"
      >
        {turns.map((turn) => (
          <div key={turn.id} className="flex flex-col gap-3">
            <p className="bg-ink text-surface max-w-[88%] self-end rounded-[12px_12px_2px_12px] px-3.5 py-2.5">
              <span className="sr-only">You asked: </span>
              {turn.question}
            </p>
            <Answer turn={turn} />
          </div>
        ))}
        {turns.length === 0 && (
          <div className="flex flex-col gap-2">
            <p className="text-muted text-xs font-semibold tracking-wider uppercase">Try asking</p>
            {suggestions.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => ask(suggestion)}
                className="border-line-strong bg-surface hover:border-ai-line min-h-11 rounded-(--radius-control) border px-3 py-2 text-left font-medium"
              >
                {suggestion}
              </button>
            ))}
          </div>
        )}
      </div>

      <p role="status" className="sr-only">
        {announcement(last)}
      </p>

      <form
        onSubmit={submit}
        className="border-muted bg-surface flex gap-2 rounded-(--radius-card) border p-1.5"
      >
        <label htmlFor="assistant-question" className="sr-only">
          Ask about the data
        </label>
        <input
          ref={input}
          id="assistant-question"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Ask about the data"
          autoComplete="off"
          maxLength={500}
          className="min-h-11 min-w-0 flex-1 bg-transparent px-2"
        />
        {isStreaming ? (
          <button
            key="stop"
            type="button"
            onClick={stop}
            className="bg-ink text-surface inline-flex min-h-11 items-center gap-2 rounded-(--radius-control) px-4 font-semibold"
          >
            <svg width="12" height="12" aria-hidden="true">
              <rect width="12" height="12" rx="2" fill="currentColor" />
            </svg>
            Stop
          </button>
        ) : (
          <button
            key="ask"
            type="submit"
            disabled={!draft.trim()}
            className="bg-ai text-surface min-h-11 rounded-(--radius-control) px-4 font-semibold disabled:opacity-50"
          >
            Ask
          </button>
        )}
      </form>
    </aside>
  );
}
