import { expect, test } from "@playwright/test";

test("a shared link restores the view, and back/forward replays each step", async ({ page }) => {
  // Deep link: Germany, March 2026, analyst view.
  await page.goto("/eu/de?period=2026-03&view=analyst");

  await expect(page.getByRole("heading", { level: 1, name: "Germany" })).toBeVisible();
  await expect(page.getByLabel("Period")).toHaveValue("2026-03");
  await expect(page.getByRole("button", { name: "Analyst" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.getByText("$1.21M", { exact: true })).toBeVisible();

  // Drill into a product: the path changes, the filters come along.
  await page
    .getByRole("navigation", { name: "Markets" })
    .getByRole("link", { name: "Veltrix" })
    .click();
  await expect(page).toHaveURL(/\/eu\/de\/veltrix\?period=2026-03&view=analyst$/);
  await expect(page.getByRole("heading", { level: 1, name: "Veltrix" })).toBeVisible();

  // Change the period: a new history entry.
  await page.getByLabel("Period").selectOption("2026-05");
  await expect(page).toHaveURL(/\/eu\/de\/veltrix\?view=analyst$/);
  await expect(page.getByText("$574K", { exact: true })).toBeVisible();

  // Climb back up through the breadcrumb.
  await page
    .getByRole("navigation", { name: "Drill path" })
    .getByRole("link", { name: "Europe" })
    .click();
  await expect(page.getByRole("heading", { level: 1, name: "Europe" })).toBeVisible();
  await expect(page.getByRole("table", { name: /^Markets,/ }).getByRole("row")).toHaveCount(1 + 5);

  // Back, back: product in May, then product in March.
  await page.goBack();
  await expect(page.getByRole("heading", { level: 1, name: "Veltrix" })).toBeVisible();
  await expect(page.getByLabel("Period")).toHaveValue("2026-05");
  await page.goBack();
  await expect(page.getByLabel("Period")).toHaveValue("2026-03");
  await page.goForward();
  await expect(page.getByLabel("Period")).toHaveValue("2026-05");
});

test("an address that names nothing in the dataset is a 404, not an empty dashboard", async ({
  page,
}) => {
  const response = await page.goto("/eu/atlantis");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Nothing at this address" })).toBeVisible();
});
