import { screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { expect, test } from "vitest";
import data from "@/data/data.json";
import { server } from "@/test/server";
import { renderApp } from "@/test/render";
import { MarketsTable } from "./markets-table";
import { KpiTiles } from "./kpi-tiles";
import { NeedsAttention, RegionsVsForecast } from "./overview-panels";

/*
 * The whole data path at once: fetch -> schema validation -> selectors ->
 * formatters -> DOM. The expected figures were worked out by hand from
 * data.json, so a wrong sum, ratio or format fails here.
 */

const portfolio = { level: "portfolio" } as const;

test("shows portfolio totals and each market's figures for the chosen month", async () => {
  renderApp(
    <>
      <KpiTiles scope={portfolio} period="2026-05" />
      <MarketsTable scope={portfolio} period="2026-05" />
    </>,
  );

  expect(await screen.findByText("$22.9M")).toBeVisible();
  expect(screen.getByText(/\$22,850,419/)).toBeVisible();
  expect(screen.getByText("+7.3%")).toBeVisible();
  expect(screen.getByText("100.4%")).toBeVisible();

  expect(screen.getAllByRole("row")).toHaveLength(1 + 13);
  const germany = within(screen.getByRole("row", { name: /Germany/ }));
  expect(germany.getByText("$1.68M")).toBeVisible();
  expect(germany.getByText("-9.7%")).toBeVisible();
  expect(germany.getByText("92.2%")).toBeVisible();
  expect(germany.getByText("Off track")).toBeVisible();
});

test("follows the period: March 2026 shows Germany's dip", async () => {
  renderApp(<MarketsTable scope={{ level: "region", regionId: "eu" }} period="2026-03" />);

  const germany = within(await screen.findByRole("row", { name: /Germany/ }));
  expect(germany.getByText("$1.21M")).toBeVisible();
  expect(screen.getAllByRole("row")).toHaveLength(1 + 5);
});

test("the overview ranks what is off plan and links each row into the drill path", async () => {
  renderApp(
    <>
      <NeedsAttention scope={portfolio} period="2026-05" />
      <RegionsVsForecast period="2026-05" />
    </>,
  );

  // Off track before at risk, then furthest below forecast first.
  const attention = within(await screen.findByRole("region", { name: "Needs attention" }));
  const rows = attention.getAllByRole("link");
  expect(
    rows.map((row) => row.textContent?.match(/^[A-Z][a-z]+( [A-Z][a-z]+)?(?=Off|At)/)?.[0]),
  ).toEqual(["Germany", "Spain", "Italy", "United Kingdom", "Brazil", "France"]);
  expect(rows[0]).toHaveAttribute("href", "/eu/de");
  expect(rows[0]).toHaveTextContent("$141K below forecast");
  expect(rows[0]).toHaveTextContent("Revenue fell 27% versus the prior month.");

  const regions = within(screen.getByRole("region", { name: "Regions against forecast" }));
  const europe = regions.getByRole("link", { name: /Europe/ });
  expect(europe).toHaveAttribute("href", "/eu");
  expect(europe).toHaveTextContent("95.4%");
});

test("refuses a dataset that breaks the contract instead of rendering wrong numbers", async () => {
  const broken = structuredClone(data);
  broken.series[0]!.marketId = "nowhere";
  server.use(http.get("*/api/dataset", () => HttpResponse.json(broken)));

  await expect(
    (async () => {
      const { datasetQuery } = await import("@/lib/data/dataset-query");
      const { QueryClient } = await import("@tanstack/react-query");
      return new QueryClient().fetchQuery({ ...datasetQuery, retry: false });
    })(),
  ).rejects.toThrow(/unknown id/);
});
