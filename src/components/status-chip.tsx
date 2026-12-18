import type { Status } from "@/lib/data/schema";

export const STATUS_LABEL: Record<Status, string> = {
  on_track: "On track",
  at_risk: "At risk",
  off_track: "Off track",
};

const CHIP_CLASS: Record<Status, string> = {
  on_track: "bg-on-track-bg text-on-track-fg",
  at_risk: "bg-at-risk-bg text-at-risk-fg",
  off_track: "bg-off-track-bg text-off-track-fg",
};

/** Circle, triangle, square: status reads by shape as well as by colour. */
export function StatusGlyph({
  status,
  className,
}: {
  status: Status;
  className?: string;
}) {
  return (
    <svg
      width="10"
      height="10"
      viewBox="0 0 10 10"
      aria-hidden="true"
      className={className}
    >
      {status === "on_track" && (
        <circle cx="5" cy="5" r="4.5" fill="currentColor" />
      )}
      {status === "at_risk" && <path d="M5 0.5l5 9H0z" fill="currentColor" />}
      {status === "off_track" && (
        <rect x="0.5" y="0.5" width="9" height="9" fill="currentColor" />
      )}
    </svg>
  );
}

export function StatusChip({
  status,
  label,
}: {
  status: Status;
  label?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${CHIP_CLASS[status]}`}
    >
      <StatusGlyph status={status} />
      {label ?? STATUS_LABEL[status]}
    </span>
  );
}
