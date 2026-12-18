import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { renderApp } from "@/test/render";
import { HeatTable } from "./heat-table";
import { MarketMap } from "./market-map";
import { TimeSeries } from "./time-series";

/*
 * Charts are checked through what a keyboard or screen-reader user gets from
 * them: a readable value, a way to act, and the same numbers as a table.
 */

const germany = { level: "market", marketId: "de" } as const;
const href = (scope: { level: string; marketId?: string }, period?: string) =>
  `/${scope.marketId ?? ""}${period ? `?period=${period}` : ""}`;

test("the time series can be read and driven from the keyboard, and has a table", async () => {
  const user = userEvent.setup();
  const onSelect = vi.fn();
  renderApp(<TimeSeries scope={germany} period="2026-05" onSelectPeriod={onSelect} />);

  const months = await screen.findByRole("slider", { name: /Month/ });
  expect(months).toHaveAttribute(
    "aria-valuetext",
    expect.stringContaining("May 2026: actual $1.68M"),
  );

  // Two months back is the flagged dip; its note is part of what is read out.
  months.focus();
  await user.keyboard("{ArrowLeft}{ArrowLeft}");
  expect(months).toHaveAttribute(
    "aria-valuetext",
    expect.stringMatching(/March 2026: actual \$1\.21M.*Revenue fell 27% versus the prior month\./),
  );
  await user.keyboard("{Enter}");
  expect(onSelect).toHaveBeenCalledWith("2026-03");

  await user.click(screen.getByRole("button", { name: "Show as table" }));
  const march = within(screen.getByRole("row", { name: /Mar 2026/ }));
  expect(march.getByText("$1,211,930")).toBeVisible();
  expect(screen.getAllByRole("row")).toHaveLength(1 + 24);
});

test("every market on the map is a named link, and the measure can be changed", async () => {
  const user = userEvent.setup();
  const onKpiChange = vi.fn();
  renderApp(
    <MarketMap
      scope={{ level: "portfolio" }}
      period="2026-05"
      kpi="attainment"
      onKpiChange={onKpiChange}
      hrefFor={href}
    />,
  );

  const map = within(await screen.findByRole("group", { name: /Map of markets/ }));
  expect(map.getAllByRole("link")).toHaveLength(13);
  expect(map.getByRole("link", { name: "Germany: 92.2% of forecast, off track" })).toHaveAttribute(
    "href",
    "/de",
  );

  await user.selectOptions(screen.getByLabelText("Colour by"), "growth");
  expect(onKpiChange).toHaveBeenCalledWith("growth");
});

test("the heat map is a real table whose cells open a market at a month", async () => {
  renderApp(
    <HeatTable
      scope={{ level: "region", regionId: "eu" }}
      period="2026-05"
      kpi="attainment"
      hrefFor={href}
    />,
  );

  const table = await screen.findByRole("table", { name: /Forecast attainment by month/ });
  expect(within(table).getAllByRole("columnheader")).toHaveLength(12);
  expect(
    within(table)
      .getAllByRole("rowheader")
      .map((h) => h.textContent),
  ).toEqual(["Germany", "United Kingdom", "France", "Italy", "Spain"]);
  const dip = within(table).getByRole("link", {
    name: "Germany, March 2026: 92.2% of forecast, flagged anomaly",
  });
  expect(dip).toHaveAttribute("href", "/de?period=2026-03");
});
