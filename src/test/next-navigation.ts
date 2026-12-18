import { vi } from "vitest";

/*
 * Component tests run outside the Next router, so the three navigation hooks
 * the app reads get plain stand-ins. Routing itself is covered end to end.
 */
vi.mock("next/navigation", () => ({
  useParams: () => ({}),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
}));
