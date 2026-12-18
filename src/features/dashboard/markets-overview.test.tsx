import { screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { expect, test } from "vitest";
import data from "@/data/data.json";
import { server } from "@/test/server";
import { renderApp } from "@/test/render";
import { MarketsTable } from "./markets-table";
import { ScopeTotals } from "./portfolio-totals";

/*
 * The whole data path at once: fetch -> schema validation -> selectors ->
 * formatters -> DOM. The expected figures were worked out by hand from
 * data.json, so a wrong sum, ratio or format fails here.
 */

const portfolio = { level: "portfolio" } as const;

test("shows portfolio totals and each market's figures for the chosen month", async () => {
  renderApp(
    <>
      <ScopeTotals scope={portfolio} period="2026-05" />
      <MarketsTable scope={portfolio} period="2026-05" />
    </>,
  );

  expect(await screen.findByText("$22.9M")).toBeVisible();
  expect(screen.getByText("$22,850,419")).toBeVisible();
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
  renderApp(
    <MarketsTable
      scope={{ level: "region", regionId: "eu" }}
      period="2026-03"
    />,
  );

  const germany = within(await screen.findByRole("row", { name: /Germany/ }));
  expect(germany.getByText("$1.21M")).toBeVisible();
  expect(screen.getAllByRole("row")).toHaveLength(1 + 5);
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
