"use client";

import { Component, type ReactNode } from "react";
import { reportError } from "@/lib/monitoring";

/**
 * Contains a failure to the panel it happened in. One chart throwing should
 * cost the reader that chart, not the page and not their conversation.
 */
export class PanelBoundary extends Component<
  { name: string; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    reportError(error, `panel: ${this.props.name}`);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div
        role="alert"
        className="border-line-strong bg-surface flex flex-wrap items-center gap-3 rounded-(--radius-card) border border-dashed p-4"
      >
        <p className="min-w-0 flex-1 basis-56">
          <span className="font-semibold">{this.props.name} could not be shown.</span>{" "}
          <span className="text-muted">The rest of the page is unaffected.</span>
        </p>
        <button
          type="button"
          onClick={() => this.setState({ failed: false })}
          className="border-line-strong inline-flex min-h-9 items-center rounded-(--radius-control) border px-3 text-[13px] font-medium"
        >
          Try again
        </button>
      </div>
    );
  }
}
