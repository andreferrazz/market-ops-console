import Link from "next/link";
import { Breadcrumb } from "@/features/dashboard/breadcrumb";
import { AssistantToggle, PeriodPicker, ViewToggle } from "@/features/dashboard/view-controls";

export function AppHeader() {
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
      <Breadcrumb />
      <div className="flex-1" />
      <PeriodPicker />
      <ViewToggle />
      <AssistantToggle />
    </header>
  );
}
