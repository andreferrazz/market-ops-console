import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { PanelBoundary } from "./panel-boundary";

test("a panel that throws is replaced by a fallback, its neighbours stay, and it can recover", async () => {
  const errors = vi.spyOn(console, "error").mockImplementation(() => {});
  let broken = true;
  const Chart = () => {
    if (broken) throw new Error("bad data point");
    return <p>Chart drawn</p>;
  };

  render(
    <>
      <PanelBoundary name="The map">
        <Chart />
      </PanelBoundary>
      <PanelBoundary name="The markets table">
        <p>Table drawn</p>
      </PanelBoundary>
    </>,
  );

  expect(screen.getByRole("alert")).toHaveTextContent("The map could not be shown.");
  expect(screen.getByText("Table drawn")).toBeVisible();
  // The failure was reported, with the panel it came from.
  expect(errors).toHaveBeenCalledWith("[panel: The map]", "bad data point");

  broken = false;
  await userEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(screen.getByText("Chart drawn")).toBeVisible();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  errors.mockRestore();
});
