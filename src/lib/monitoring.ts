/*
 * The one place the app reports problems and performance. Nothing is wired to
 * a vendor: set NEXT_PUBLIC_TELEMETRY_URL and events are posted there as JSON;
 * leave it unset and they go to the console. Swapping in Sentry or Datadog
 * means changing this file only.
 */

const endpoint = process.env.NEXT_PUBLIC_TELEMETRY_URL;

type TelemetryEvent =
  | { kind: "error"; message: string; stack?: string; where: string }
  | { kind: "vital"; name: string; value: number; rating?: string };

function send(event: TelemetryEvent) {
  const payload = { ...event, path: globalThis.location?.pathname, at: Date.now() };
  if (endpoint && typeof navigator !== "undefined") {
    // sendBeacon survives the page being closed, which is when vitals are final.
    navigator.sendBeacon(endpoint, JSON.stringify(payload));
    return;
  }
  if (event.kind === "error") console.error(`[${event.where}]`, event.message);
  else if (process.env.NODE_ENV !== "production") console.debug("[vital]", event.name, event.value);
}

/** Report a caught error. `where` names the boundary or handler that caught it. */
export function reportError(error: unknown, where: string) {
  const known = error instanceof Error;
  send({
    kind: "error",
    where,
    message: known ? error.message : String(error),
    stack: known ? error.stack : undefined,
  });
}

export function reportVital(metric: { name: string; value: number; rating?: string }) {
  send({
    kind: "vital",
    name: metric.name,
    value: Math.round(metric.value * 100) / 100,
    rating: metric.rating,
  });
}
