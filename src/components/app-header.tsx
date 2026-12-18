import Link from "next/link";

export function AppHeader() {
  return (
    <header className="border-line bg-surface flex flex-wrap items-center gap-4 border-b px-6 py-2.5">
      <Link
        href="/"
        className="font-display flex items-center gap-2.5 text-base font-bold"
      >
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
    </header>
  );
}
