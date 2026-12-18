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

## Phase 3: assistant, streaming core

- **The stream contract is a Zod schema shared by both ends.** The mock route
  builds events from it; the browser validates every event against it. A
  malformed event is an error state, never a half-rendered answer.
- **`fetch` + a reader, not `EventSource`**, because the endpoint is a POST.
  The parser buffers until a blank line, so events split across network chunks
  are handled (there is a test that cuts the stream into 7-byte pieces).
- **Conversation state is a reducer in a provider above the pages**, not the
  query cache: it is driven by a stream and belongs to this tab. Sitting above
  the pages means following a citation does not lose the thread.
- **Stop aborts the request and keeps the partial text**, labelled "partial,
  unchecked", with no sources and no confidence: those only arrive with the
  final event, and showing them early would overstate what is known.
- **A stream that closes without a final event is an error**, not a short
  answer.
- **Citations are resolved against the dataset.** The label, the figures and
  the link all come from the data; the model's own label is ignored. A
  citation that points at nothing is counted and shown as unverifiable.
- **Claims are tied to evidence by name.** Fixtures cite per answer, not per
  sentence, so the first mention of a cited market in the text gets the
  source number. A real model should return character offsets instead.
- **Trust is shown by form, not colour alone:** dashed violet = AI-written,
  solid ink = read from source data; low confidence changes the border, the
  ground, the meter and adds a sentence; a refusal is a different component
  with no confidence meter at all.
- **Model output is rendered as text nodes only.** No markdown, no HTML.
- **Screen readers get one announcement per state change**, not one per token.
- **`X-Accel-Buffering: no`** on the route so a reverse proxy does not turn
  the stream into one lump.

## Phase 4: executive overview

- **The executive view answers three questions before any table:** how are we
  doing (tiles), what needs me (ranked list), where is it (regions, movers).
  The analyst view skips the panels and goes straight to the dense table.
- **"Needs attention" sorts by status, then by distance below forecast.**
  Status comes from the dataset; the gap and growth beside it are computed, so
  a reader can see why Spain is off track while above forecast (it is shrinking).
- **Status is only known for the latest month.** When an earlier period is
  selected the panels say "status as of May 2026" rather than implying history.
- **Region bars diverge from 100%**, so above and below forecast differ by
  direction as well as colour, and the value is always printed.
- **The sparkline is decorative** (`aria-hidden`): the figures carry the data.
- **Every row is a link into the drill path** and keeps the current filters.
