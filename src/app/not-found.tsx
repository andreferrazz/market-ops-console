import Link from "next/link";

export default function NotFound() {
  return (
    <main id="main" tabIndex={-1} className="flex flex-col items-start gap-3 p-6">
      <h1 className="font-display text-[28px] leading-tight font-semibold">
        Nothing at this address
      </h1>
      <p className="text-muted">
        The link names a region, market or product that is not in the dataset.
      </p>
      <Link href="/" className="text-above hover:text-above-strong font-semibold underline">
        Back to the portfolio
      </Link>
    </main>
  );
}
