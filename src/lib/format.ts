import type { Period } from "./data/schema";

/**
 * One place for number and date formatting. Everything goes through `Intl`
 * with an explicit locale, so server and client render the same string and a
 * different locale is a one-line change.
 */
export const LOCALE = "en-US";

const cache = new Map<string, Intl.NumberFormat>();
function numberFormat(options: Intl.NumberFormatOptions): Intl.NumberFormat {
  const key = JSON.stringify(options);
  let format = cache.get(key);
  if (!format)
    cache.set(key, (format = new Intl.NumberFormat(LOCALE, options)));
  return format;
}

/** `$22.9M` by default, `$22,850,419` with `compact: false`. */
export function formatCurrency(
  value: number,
  currency: string,
  { compact = true }: { compact?: boolean } = {},
): string {
  return numberFormat(
    compact
      ? {
          style: "currency",
          currency,
          notation: "compact",
          minimumSignificantDigits: 3,
          maximumSignificantDigits: 3,
        }
      : { style: "currency", currency, maximumFractionDigits: 0 },
  ).format(value);
}

export function formatNumber(value: number): string {
  return numberFormat({ maximumFractionDigits: 0 }).format(value);
}

/**
 * Takes a value already in percent (92.2, not 0.922). `signed` writes a real
 * minus sign or a plus, for changes; levels such as attainment stay unsigned.
 */
export function formatPercent(
  value: number,
  { signed = false, digits = 1 }: { signed?: boolean; digits?: number } = {},
): string {
  return numberFormat({
    style: "percent",
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
    signDisplay: signed ? "exceptZero" : "auto",
  }).format(value / 100);
}

const monthFormats = {
  short: new Intl.DateTimeFormat(LOCALE, {
    month: "short",
    year: "2-digit",
    timeZone: "UTC",
  }),
  long: new Intl.DateTimeFormat(LOCALE, {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }),
  full: new Intl.DateTimeFormat(LOCALE, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }),
};

/** `2026-05` -> `May 2026` (long), `May 26` (short) or `May 2026` spelled out (full). */
export function formatPeriod(
  period: Period,
  style: keyof typeof monthFormats = "long",
): string {
  return monthFormats[style].format(new Date(`${period}-01T00:00:00Z`));
}

export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat(LOCALE, {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(iso));
}
