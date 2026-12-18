import { expect, test } from "@playwright/test";

/*
 * The path the product exists for: notice a problem, drill to it, look at the
 * month it happened, ask why, and check the answer against the data.
 */
test("from the overview to a checked explanation of Germany's dip", async ({ page }) => {
  await page.goto("/");

  // 1. The overview ranks Germany first among markets needing attention.
  const attention = page.getByRole("region", { name: "Needs attention" });
  await expect(attention.getByRole("link").first()).toContainText("Germany");
  await attention.getByRole("link", { name: /Germany/ }).click();
  await expect(page).toHaveURL(/\/eu\/de$/);
  await expect(page.getByRole("heading", { level: 1, name: "Germany" })).toBeVisible();

  // 2. The market page flags the anomaly and offers the month it happened in.
  const flagged = page.getByRole("region", { name: "Flagged in the data" });
  await expect(flagged).toContainText("Revenue fell 27% versus the prior month.");
  await flagged.getByRole("link", { name: "Show March 2026" }).click();
  await expect(page).toHaveURL(/\/eu\/de\?period=2026-03$/);
  await expect(page.getByText("$1.21M", { exact: true })).toBeVisible();

  // 3. Ask why, from the place the question came up.
  await flagged.getByRole("button", { name: "Ask the assistant why" }).click();
  const answer = page.getByRole("article", { name: /AI-generated/ });
  await expect(answer.getByText("High confidence")).toBeVisible();

  // 4. Check the claim: a source opens the product behind the dip.
  await answer
    .getByRole("region", { name: "Sources" })
    .getByRole("link", { name: /Veltrix in Germany/ })
    .click();
  await expect(page).toHaveURL(/\/eu\/de\/veltrix\?period=2026-03$/);
  await expect(page.getByRole("heading", { level: 1, name: "Veltrix" })).toBeVisible();
  await expect(answer).toBeVisible();

  // 5. Back returns to the market, the conversation intact.
  await page.goBack();
  await expect(page.getByRole("heading", { level: 1, name: "Germany" })).toBeVisible();
  await expect(answer.getByText("High confidence")).toBeVisible();
});

test("the charts drive the dashboard from the keyboard alone", async ({ page }) => {
  await page.goto("/?view=analyst&assistant=false");

  // Map: a country is a link.
  const map = page.getByRole("group", { name: /Map of markets/ });
  await map.getByRole("link", { name: /^Japan:/ }).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/apac\/jp\?view=analyst&assistant=false$/);

  // Time series: arrows move through months, Enter selects one.
  const months = page.getByRole("slider", { name: /Month/ });
  await months.focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  await expect(months).toHaveAttribute("aria-valuetext", /^March 2026/);
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("Period")).toHaveValue("2026-03");

  // Heat table: a cell opens that product at that month.
  await page
    .getByRole("table", { name: /by month/ })
    .getByRole("link", { name: /^Nuvora, January 2026/ })
    .press("Enter");
  await expect(page).toHaveURL(/\/apac\/jp\/nuvora\?view=analyst&assistant=false&period=2026-01$/);

  // Comparison lives in the URL too.
  await page.goBack();
  await page.getByRole("checkbox", { name: "China" }).check();
  await expect(page).toHaveURL(/compare=cn/);
  await page.getByRole("button", { name: "Show as table" }).last().click();
  await expect(page.getByRole("table", { name: /Compared markets/ }).getByRole("row")).toHaveCount(
    4,
  );
});
