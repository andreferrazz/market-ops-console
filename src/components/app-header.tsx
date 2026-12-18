"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Breadcrumb } from "@/features/dashboard/breadcrumb";
import { AssistantToggle, PeriodPicker, ViewToggle } from "@/features/dashboard/view-controls";

export function AppHeader() {
  const onAlerts = usePathname().startsWith("/alerts");
  return (
    <header className="border-line bg-surface flex flex-wrap items-center gap-x-4 gap-y-2 border-b px-6 py-2.5">
      <Link href="/" className="font-display flex items-center gap-2.5 text-base font-bold">
        <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
          <rect width="24" height="24" rx="6" className="fill-ink" />
          <path
            d="M6 16l4-5 3 3 5-7"
            fill="none"
            className="stroke-surface"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        Market Ops
      </Link>
      {onAlerts ? (
        <Link href="/" className="text-above hover:text-above-strong underline">
          Back to the dashboard
        </Link>
      ) : (
        <Breadcrumb />
      )}
      <div className="flex-1" />
      {/* The dashboard's filters mean nothing on the alerts page. */}
      {!onAlerts && (
        <>
          <PeriodPicker />
          <ViewToggle />
          <AssistantToggle />
        </>
      )}
      <Link
        href="/alerts"
        aria-current={onAlerts ? "page" : undefined}
        className={`border-line-strong inline-flex h-9 items-center rounded-(--radius-control) border px-3.5 font-medium ${onAlerts ? "bg-ink text-surface" : "bg-surface"}`}
      >
        Alerts
      </Link>
    </header>
  );
}
