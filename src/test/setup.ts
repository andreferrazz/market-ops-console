import "@testing-library/jest-dom/vitest";
import "./next-navigation";
import { cleanup } from "@testing-library/react";
import { afterAll, afterEach, beforeAll } from "vitest";
import { server } from "./server";

// Node's fetch has no page to resolve "/api/..." against, so give it one.
const nativeFetch = globalThis.fetch;
globalThis.fetch = (input, init) =>
  nativeFetch(typeof input === "string" ? new URL(input, window.location.origin) : input, init);

beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
afterEach(() => {
  cleanup();
  server.resetHandlers();
});
afterAll(() => server.close());

// jsdom has no layout, so it has no ResizeObserver. Charts fall back to their initial width.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

// jsdom does not implement scrolling.
Element.prototype.scrollIntoView ??= () => {};
