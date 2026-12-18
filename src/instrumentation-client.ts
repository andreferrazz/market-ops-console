import { reportError } from "@/lib/monitoring";

// Runs before the app's own code. Catches what no error boundary can:
// errors in event handlers and promises nobody awaited.
window.addEventListener("error", (event) => reportError(event.error ?? event.message, "window"));
window.addEventListener("unhandledrejection", (event) => reportError(event.reason, "promise"));
