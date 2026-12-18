import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/*
 * Automated checks catch perhaps a third of accessibility problems. This
 * covers that third on every screen, plus the keyboard paths that matter most.
 * A real screen-reader pass is still a manual job.
 */

async function audit(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  return results.violations.map(
    (v) => `${v.id}: ${v.help} (${v.nodes.length}) ${v.nodes[0]?.target}`,
  );
}

const screens = [
  ["executive overview", "/"],
  ["analyst view of a market", "/eu/de?view=analyst&compare=fr,cn&period=2026-03"],
  ["a product", "/apac/jp/nuvora"],
  ["alert rules", "/alerts"],
  ["not found", "/eu/atlantis"],
] as const;

for (const [name, path] of screens) {
  test(`no WCAG A/AA violations: ${name}`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await audit(page)).toEqual([]);
  });
}

test("no violations in the assistant's answer states or the form's error state", async ({
  page,
}) => {
  await page.goto("/");
  const input = page.getByLabel("Ask about the data");
  for (const question of [
    "Which markets are at risk?",
    "What's driving the forecast miss?",
    "What about next year?",
    "force error",
  ]) {
    await input.fill(question);
    await input.press("Enter");
    await expect(page.getByRole("button", { name: "Ask", exact: true })).toBeVisible({
      timeout: 15_000,
    });
  }
  expect(await audit(page)).toEqual([]);

  await page.goto("/alerts");
  await page.getByRole("button", { name: "Save rule" }).click();
  await expect(page.getByText("Enter an email address")).toBeVisible();
  expect(await audit(page)).toEqual([]);
});

test("on a wide screen the page itself never scrolls, so the header stays put", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/?view=analyst");
  // Visually hidden text inside a scrolling column must not stretch the document.
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(900);
  await page.getByRole("table", { name: /^Markets,/ }).scrollIntoViewIfNeeded();
  await expect(page.getByRole("banner")).toBeInViewport({ ratio: 1 });
});

test("keyboard: skip link, visible focus, and the assistant without a mouse", async ({ page }) => {
  await page.goto("/");

  // The first Tab reaches a skip link that moves focus past the header.
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip to content" });
  await expect(skip).toBeFocused();
  await expect(skip).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page.locator("#main")).toBeFocused();

  // Ask, stop, and read the result using only the keyboard.
  await page.getByLabel("Ask about the data").focus();
  await page.keyboard.type("Give me a full summary");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Stop" })).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Stop" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Stopped · partial, unchecked")).toBeVisible();
  // Focus is not lost when the Stop button disappears.
  await expect(page.locator("body")).not.toBeFocused();
});
