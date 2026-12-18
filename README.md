# Market Ops Console

A console for reading market performance and asking questions about it: a
drill-down dashboard and a streaming assistant whose answers can be checked
against the data.

**Live:** https://market-ops.andreferraz.com ·
**Walkthrough (37 s):** [docs/walkthrough.mp4](docs/walkthrough.mp4)

![Executive overview with a completed assistant answer](docs/screenshots/01-executive-overview.png)

More screenshots: [analyst view](docs/screenshots/02-analyst-market.png) ·
[heat table and radar](docs/screenshots/03-heat-table-and-radar.png) ·
[map and time series](docs/screenshots/04-map-and-time-series.png) ·
[assistant states](docs/screenshots/05-assistant-states.png) ·
[alert rule form](docs/screenshots/06-alert-rule-form.png) ·
[phone](docs/screenshots/07-phone.png)

> **Before submitting.** Sections (a), (b), (c) and (f) below are facts about the
> repository. Sections marked **To write** are the ones the brief asks to be in
> the author's own words. Each lists the facts to draw on and points at
> [docs/DECISIONS.md](docs/DECISIONS.md), the decision log kept while building.
> Delete this note when they are written.

## a. Quick setup

Needs Node 24+ and pnpm 10.

```bash
pnpm install
pnpm dev            # http://localhost:3000
```

| Command                | What it does                                             |
| ---------------------- | -------------------------------------------------------- |
| `pnpm test`            | 18 integration tests (Vitest, Testing Library, MSW)      |
| `pnpm e2e`             | 14 browser tests (Playwright) against a production build |
| `pnpm lint`            | ESLint, `any` is an error                                |
| `pnpm typecheck`       | Route types, then `tsc --noEmit`                         |
| `pnpm build`           | Production build (standalone output)                     |
| `docker build -t mo .` | The image CI builds and the live site runs               |

Things to try: ask "Why did Germany's revenue dip in March?", "What will sales
be next year?" (a refusal), "Give me a full summary" and press Stop, or
anything containing "force error". On the Alerts page, a rule whose name
contains "fail" makes the save fail.

## b. Architecture overview

```mermaid
flowchart LR
  subgraph Server
    data[(data.json)] --> ds[getDataset<br/>Zod-validated once]
    fx[(fixtures.json)] --> chat["POST /api/chat<br/>SSE stream"]
    ds --> page["page.tsx<br/>validates the URL path, 404s"]
    ds --> api["GET /api/dataset"]
    alerts["/api/alerts<br/>in-memory mock"]
  end
  subgraph Browser
    url{{URL<br/>path = drill level<br/>query = period, kpi, compare, view}}
    rq[(TanStack Query cache<br/>dataset, alert rules)]
    sel[selectors<br/>pure functions]
    dash[Dashboard panels and charts]
    conv[Chat reducer<br/>turns, stream status]
    asst[Assistant panel]
  end
  page -- "dehydrated cache" --> rq
  api -.-> rq
  rq --> sel --> dash
  url --> dash
  dash -- "links" --> url
  chat -- "typed events" --> conv --> asst
  rq --> asst
  asst -- "source links" --> url
  dash -- "ask why" --> conv
  alerts <--> rq
```

**Each kind of state has one owner.**

| State                                   | Owner                         | Why there                                                        |
| --------------------------------------- | ----------------------------- | ---------------------------------------------------------------- |
| The dataset, saved alert rules          | TanStack Query (server state) | Fetched, cached, seeded on the server, invalidated after a save  |
| Drill level, period, KPI, compare, view | The URL                       | Shareable, survives reload, back and forward replay each step    |
| The conversation and its stream         | A reducer in a provider       | Driven by a stream, belongs to this tab, must survive navigation |
| Form values                             | React Hook Form               | Local to the form until saved                                    |

Nothing is stored twice. Components read the URL through two hooks
(`src/features/dashboard/use-dashboard-state.ts`) and build every link through
one function, so a map country, a heat cell and an assistant source all land on
the same kind of address.

**Where things live.**

```
src/app/            routes: the dashboard catch-all, /alerts, three mock APIs, error fallbacks
src/features/       dashboard, charts, assistant, alerts: components plus their tests
src/lib/data/       dataset schema, selectors, overview "insights"
src/lib/chat/       stream event schema, stream reader, citation resolver
src/lib/alerts/     the rule schema and the rule evaluator
src/lib/url/        the one mapping between a URL path and a drill level
src/components/     shared pieces: chart frame, status chip, error boundary
```

**Server and client components.** The page is a server component that checks
the path against the dataset (so an unknown market is a real 404) and seeds the
query cache. Everything interactive below it is client components that render
on the server too, so the first HTML already has the figures.

## c. Productionising it

What is wired up in this repository:

| Concern                  | What exists                                                                                                      | Where                                                                                |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| CI                       | Format, lint, typecheck, integration tests, build, and browser tests on every PR                                 | `.github/workflows/ci.yml`                                                           |
| CD                       | Docker image built and pushed to GHCR on every push; Dokploy pulls it                                            | `.github/workflows/image.yml`, `Dockerfile`                                          |
| Serving                  | Next standalone server in a `node:24-alpine` image, non-root; static assets fingerprinted by Next                | `next.config.ts`                                                                     |
| Error containment        | A boundary per panel, per route, and for the root layout                                                         | `src/components/panel-boundary.tsx`, `src/app/error.tsx`, `src/app/global-error.tsx` |
| Error tracking           | One module receives caught errors, uncaught errors and promise rejections                                        | `src/lib/monitoring.ts`, `src/instrumentation-client.ts`                             |
| RUM                      | Core Web Vitals sent through the same module with `sendBeacon`                                                   | `src/components/web-vitals.tsx`                                                      |
| Safe model output        | Rendered as text nodes only; every stream event validated against a schema; a stream that ends early is an error | `src/lib/chat/`, `src/features/assistant/answer.tsx`                                 |
| Streaming behind a proxy | `X-Accel-Buffering: no`; streaming checked on the live site                                                      | `src/app/api/chat/route.ts`                                                          |
| Performance              | Map outlines pre-projected and loaded after the page is interactive; uncontrolled form inputs                    | `scripts/build-map.mjs`, `src/features/dashboard/dashboard.tsx`                      |
| Security headers         | `nosniff`, `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy`                                            | `next.config.ts`                                                                     |

Measured on throttled Chromium against a local production server (slow 4G, 4x
CPU slowdown): first and largest contentful paint about 0.65 s, layout shift
0.06 or less, main thread blocked under 100 ms, overview HTML 42 KB gzipped,
about 265 KB of JavaScript before the map loads. These are lab numbers from one
machine, not field data.

Not wired up: a telemetry backend (events go to the console unless
`NEXT_PUBLIC_TELEMETRY_URL` is set), a Content-Security-Policy (Next's inline
scripts need nonces), performance budgets enforced in CI, automatic redeploy
(the Dokploy deploy hook secret is not set, so deploys are triggered by hand),
and authentication.

> **To write:** how you would take this from here to real users. What budget
> you would enforce and where, which vendor you would plug into
> `monitoring.ts`, how the dataset would be cached once it comes from an API.

## d. Front-end approach and decisions

> **To write.** The brief wants what you weighed and why, per topic. The facts,
> with the rejected options, are in [docs/DECISIONS.md](docs/DECISIONS.md):
>
> - **Framework:** Next.js 16 App Router, React 19. Cache Components mode was
>   tried and turned off because it conflicted with TanStack Query (phase 1).
> - **Design system:** Tailwind 4 with tokens in `src/app/globals.css`; no
>   component library. Blue above forecast, orange below, status by shape.
> - **Streaming:** `fetch` and a stream reader, because `EventSource` cannot
>   POST; events validated with Zod (phase 3).
> - **Trust:** dashed violet for AI text, solid ink for source data; sources
>   resolved against the dataset; low confidence, refusal, stopped and failed
>   each look different (phase 3).
> - **Data viz:** visx for scales, axes and lines; plain SVG for the map and
>   radar; map projected ahead of time (phase 5).
> - **State:** the table in section (b).
> - **Coordinated views and URL:** path for the drill level, nuqs for typed
>   query params (phase 2).
> - **Forms:** React Hook Form with one Zod schema shared with the server
>   (phase 7).

## e. Accessibility

Facts:

- axe runs in CI on five screens and two error states with WCAG 2.0, 2.1 and
  2.2 A/AA rules: 0 violations (`e2e/accessibility.spec.ts`).
- Keyboard: skip link; map countries and heat cells are links; the time series
  is a slider over months; a keyboard-only test drives all four charts.
- Every chart has a table view; the heat map is a table.
- Colour is never the only signal: status has a shape, anomalies a diamond,
  radar series a dash and marker, heat cells print their value.
- The assistant announces state changes once, not every token; focus returns to
  the question box when Stop, Try again or Dismiss remove themselves.
- Form errors are tied to their inputs and focus moves to an invalid field.
- Animation is disabled under `prefers-reduced-motion`.

Not done: a pass with a real screen reader, a zoom and reflow check at 400%,
and a contrast check of chart colours against each other (axe checks text).

> **To write:** your approach, and what you would add.

## f. Testing

No unit tests, by choice: only tests that exercise a user-visible behaviour
through real modules.

**Integration (Vitest, Testing Library, MSW), 18 tests in 5 files.** They render
real components against the real dataset and a network mocked at the HTTP level.

- `markets-overview.test.tsx`: figures worked out by hand from `data.json`, the
  ranking of markets needing attention, and a broken dataset being refused.
- `assistant.test.tsx`: streaming, a stream cut into 7-byte chunks, Stop, the
  error state, low confidence and refusal, sources resolved against the data.
- `charts.test.tsx`: the time series by keyboard, the map as named links, the
  heat map as a table.
- `alerts.test.tsx`: the live preview, cross-field validation, optimistic save,
  rollback, and a server refusal landing on its field.
- `panel-boundary.test.tsx`: a failing panel is contained and can recover.

**End to end (Playwright), 14 tests in 4 specs,** against the production build:
deep link and back/forward; the 404; ask, stream and follow a source; refusal
and Stop; the main journey from the overview to a checked explanation; the
charts by keyboard only; the accessibility audit; the page not scrolling behind its header.

Skipped on purpose: unit tests of selectors and formatters (covered through the
integration tests with hand-computed figures), visual regression, cross-browser
runs (Chromium only), and load testing.

> **To write:** why this split, in your words.

## g. Key technical decisions

> **To write.** Pick the handful you would defend in an interview.
> [docs/DECISIONS.md](docs/DECISIONS.md) has all of them by phase. Candidates:
> the URL as the single source of truth for the view; computing attainment and
> growth from the series instead of trusting the precomputed KPIs (92.2% versus
> 92.0% for Germany); resolving citations against the dataset rather than
> showing the model's labels; pre-projecting the map; one schema for the form
> and the endpoint.

## h. Engineering standards

Facts: strict TypeScript with `noUncheckedIndexedAccess`; `any` is a lint
error; Prettier and ESLint in CI; one stacked pull request per phase, each with
measured test results in its description; design tokens only, no raw colours in
components; a decision log per phase.

Skipped: unit tests, Storybook, visual regression, commit message linting,
internationalisation (English and `en-US` number formats only), dark mode.

> **To write:** which of these you hold to and why, and which you skipped
> deliberately.

## i. How AI tools were used

> **To write.** This section in particular has to be yours. What happened:
>
> - Claude Code was used for the whole build: first mockups of the four
>   screens, then a ten-phase plan with a testable result per task, then the
>   implementation, one pull request per phase, stacked, left unmerged for
>   review.
> - Standing rules lived in a global `CLAUDE.md` (a fixed five-heading PR
>   format with measured results, enforced by a hook) and the repository's
>   `AGENTS.md` (read the installed Next.js docs before using an API).
> - Checks the agent had to pass on every phase: lint, typecheck, integration
>   tests, browser tests, and a screenshot it looked at before committing.
>
> Say what you reviewed and changed, what you would not delegate, and how you
> keep the result at your standard.

## j. With more time

Known gaps, from the pull requests' follow-ups:

- The assistant ties a claim to its evidence by matching market names in the
  text, because the fixtures cite per answer. A real model should return
  character offsets per claim.
- Only the Germany question has a specific mock answer.
- No screen-reader pass; no Content-Security-Policy; no budgets enforced in CI.
- On a phone the assistant sits under the dashboard rather than in a drawer.
- With several invalid fields, focus does not always land on the first one
  visually.
- Saved alert rules live in memory and reset on deploy.

> **To write:** what you would do differently, not only what is missing.
