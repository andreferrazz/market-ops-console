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

## Phase 5: charts

- **Four charts, each chosen for one question:** time series (how did we get
  here), map (where), heat table (when and where together), radar (how does
  this market compare).
- **Every chart has the same numbers as a table one click away**, and the heat
  map simply is a table: headers, printed values, a link per cell.
- **Keyboard access uses native semantics, not a custom grid.** Map countries
  and heat cells are links. The time series is a `slider` over months whose
  `aria-valuetext` is the full readout; Enter makes that month the period.
- **The world map is projected ahead of time** (`pnpm build:map`) into path
  strings. The browser ships 30 KB of gzipped paths and no projection library
  or atlas. Cost: changing the projection means rerunning a script.
- **visx for scales, axes and line shapes only.** The radar and the map are
  plain SVG: less code than bending a library to them.
- **Colour is never alone.** Diverging scale for measures with a midpoint
  (attainment around 100%, growth around 0), sequential for sizes. Values are
  printed in heat cells, status is a shape on the map, radar series differ in
  dash and marker, anomalies are a diamond.
- **The radar normalises each axis from the lowest market to the highest**, and
  says so. It shows position in the field, not absolute size; the median market
  is drawn for reference. Limited to three markets: more is unreadable.
- **Market share exists only for the latest month** in the data, so the heat
  table falls back to attainment and the map says "as of".
- **Charts lay out with container queries**, because the content column's
  width depends on whether the tree and the assistant are open, not on the
  viewport.
- **`@theme static`**: charts read tokens as `var(--color-…)` in SVG
  attributes, which Tailwind cannot see and would otherwise drop from the CSS.

## Phase 6: the views work together

- **Everything that navigates is a link built by one function**, so a map
  country, a heat cell, a ranked row and an assistant source all land on the
  same kind of URL and all keep the filters.
- **The dashboard hands questions to the assistant where they arise.** A
  flagged anomaly offers "Show that month" and "Ask the assistant why"; the
  assistant's sources lead back into the dashboard. That loop is the product.
- **The assistant suggests a question about what is on screen first.**
- **Two journey tests cover it end to end:** overview to a checked explanation,
  and the charts driven from the keyboard alone.

## Phase 7: alert rule form

- **One Zod schema is the rule**, used by the form (through React Hook Form's
  resolver) and by the mock endpoint. Cross-field rules live in it: a scope
  needs its region or market, "between" needs an upper bound above the lower,
  the recipient's format depends on the channel, and two conditions that can
  never both be true are refused when all must hold.
- **React Hook Form, uncontrolled inputs.** Typing in one field does not
  re-render the others; the preview subscribes to values separately.
- **Validation waits until a field is left, then follows typing** (`onTouched`):
  no errors shouted at an empty form, quick feedback once someone is fixing.
- **The live preview runs the rule against the latest month** with the same
  selectors the dashboard uses, so "would flag 2 of 5 markets" is checkable
  against the dashboard. It warns when a rule matches everything.
- **Saving is optimistic with rollback.** The rule is listed at once, marked
  as saving. On failure the list returns to its previous state and the form
  keeps everything typed. A refusal about one field (duplicate name) is shown
  on that field, not in a banner.
- **The mock endpoint is deliberately unkind:** 700 ms slow, re-validates,
  rejects duplicate names, and fails when the name contains "fail". Rules live
  in memory and are lost on restart; there is no backend to build.
- **Errors are tied to their inputs** with `aria-invalid` and
  `aria-describedby`; focus moves to an invalid field on submit.
- Known gap: with several invalid fields, focus goes to the first one in
  registration order, which for a newly added condition is not visual order.

## Phase 8: hardening

- **Failures are contained at three levels.** Each panel has its own error
  boundary (one chart failing costs that chart, not the page or the
  conversation), each route has `error.tsx`, and `global-error.tsx` covers the
  root layout. All of them report through one function.
- **Monitoring is one small module**, `src/lib/monitoring.ts`: caught errors,
  uncaught errors and promise rejections (`instrumentation-client.ts`), and
  Core Web Vitals. It posts to `NEXT_PUBLIC_TELEMETRY_URL` with `sendBeacon`
  when set, and logs otherwise. A vendor SDK would replace that one file.
- **Accessibility is tested, and the test found a real bug.** axe runs on every
  screen and on the assistant's and form's error states (0 violations). The
  keyboard test caught focus falling to the top of the page when Stop removed
  itself; focus now returns to the question box. Automated checks do not
  replace a screen-reader pass, which has not been done.
- **The map loads after the page is interactive.** Measured on throttled
  Chromium (slow 4G, 4x CPU, local server): HTML for the overview went from
  69 KB to 42 KB; first paint about 0.65 s; layout shift 0.06 or less; main
  thread blocked under 100 ms. The cost: the map is not in the server HTML.
  The markets table, which holds the same figures, is.
- **The market tree folds away on a phone**, where it pushed the content a
  screen and a half down.
- **Baseline security headers** on every response. No Content-Security-Policy
  yet: Next's inline hydration scripts need a nonce, a larger change.
- **A check on the live site found the page scrolling behind its own header.**
  Visually hidden text inside the scrolling columns was positioned against the
  document and stretched it to twice the window height. The columns are now
  positioning contexts, the body clips, and a test pins the document height.
- **Heat cells print what is announced.** They showed rounded figures (93)
  while the accessible name said 92.6%; axe flagged the mismatch (WCAG 2.5.3).
  Cells now show one decimal.
