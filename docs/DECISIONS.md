# Decision log

Short notes on choices made while building, newest phase last. Raw material
for the README, not a substitute for it.

## Phase 0: skeleton

- **Next.js App Router, strict TypeScript, `noUncheckedIndexedAccess`.** The
  brief names it; the extra compiler flag makes every array and map lookup
  admit it can miss.
- **Tailwind theme tokens, no raw hex in components.** Status, heat-scale and
  AI colours are named once in `src/app/globals.css`.
- **Docker image built by GitHub Actions, deployed on Dokploy.** `edge` follows
  the newest build of any phase branch; `latest` is main.

## Phase 1: data

- **One Zod schema is the contract.** Types are inferred from it; the file is
  validated on the server and the response again in the browser. It also checks
  that every id in the fact table exists.
- **Attainment and growth are computed from the monthly series, not read from
  the precomputed KPIs.** The precomputed attainment disagrees slightly with
  the series (Germany 92.0% against 92.2%), and only the series works for any
  period and any drill level. Share, status and anomalies have no series, so
  they come from the precomputed KPIs.
- **The dataset is server state in TanStack Query**, seeded on the server so
  the first paint has data, and never copied into component state.
- **Formatting goes through `Intl` with a fixed locale**, so server and browser
  print the same string.
- **Tests run the whole path** (fetch, validation, selectors, formatting, DOM)
  against the real dataset with MSW; no test targets a selector or formatter
  alone.
- **Next's Cache Components mode is off.** The scaffold turns it on, but it
  forbids reading the clock during prerender, which TanStack Query does when it
  stamps cache entries. With it on, the data-driven part of the page fell back
  to client-only rendering. Plain static prerendering gives a fully rendered
  first paint (38 KB of HTML after gzip, dataset included).

## Phase 2: drill-down and URL state

- **The drill path is the URL path** (`/eu/de/veltrix`); **filters are the
  query string** (`period`, `kpi`, `compare`, `view`), typed with nuqs. Neither
  is copied into component state, so a link reproduces the view and each change
  is a history entry.
- **Filters change in the browser without a server round trip**, but the page
  itself renders per request, so a shared link's period is in the first HTML.
- **Unknown paths are a real 404.** The page validates the path before any
  streaming boundary, which is why the Suspense boundary sits around the
  header only. Unknown filter values fall back to their defaults instead.
- **Period is a native `<select>`.** 24 options, keyboard and screen-reader
  behaviour for free.
- **E2E runs against the production standalone build**, the same server the
  Docker image ships.
