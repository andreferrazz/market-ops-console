"use client";

import { useEffect } from "react";
import { reportError } from "@/lib/monitoring";

/** The page-level fallback, for failures no panel boundary caught. */
export default function PageError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => reportError(error, "page"), [error]);
  return (
    <main id="main" tabIndex={-1} className="flex flex-col items-start gap-3 p-6">
      <h1 className="font-display text-[28px] leading-tight font-semibold">
        This page could not be shown
      </h1>
      <p className="text-muted max-w-prose">
        Something went wrong while loading it. The problem has been reported. Trying again often
        works; if it does not, the data service may be down.
      </p>
      <button
        type="button"
        onClick={() => retry()}
        className="bg-ink text-surface h-11 rounded-(--radius-control) px-5 font-semibold"
      >
        Try again
      </button>
    </main>
  );
}
