import { expect, test } from "@playwright/test";

test("ask a question, watch it stream, and follow a source into the dashboard", async ({
  page,
}) => {
  await page.goto("/?view=analyst");
  const assistant = page.getByRole("complementary", { name: "Assistant" });

  await assistant.getByRole("button", { name: /Why did Germany's revenue dip/ }).click();

  // While it streams there is a Stop button and the answer is marked busy.
  await expect(assistant.getByRole("button", { name: "Stop" })).toBeVisible();
  const answer = assistant.getByRole("article", { name: /AI-generated/ });
  await expect(answer).toHaveAttribute("aria-busy", "true");

  // When it completes: confidence, and sources whose figures come from the data.
  await expect(answer.getByText("High confidence")).toBeVisible();
  const march = answer
    .getByRole("region", { name: "Sources" })
    .getByRole("link", { name: /^2 ?Germany · Mar 2026/ });
  await expect(march).toContainText("$1.21M");

  // The source opens the dashboard on that market and month, and the thread survives.
  await march.click();
  await expect(page).toHaveURL(/\/eu\/de\?view=analyst&period=2026-03$/);
  await expect(page.getByRole("heading", { level: 1, name: "Germany" })).toBeVisible();
  await expect(page.getByLabel("Period")).toHaveValue("2026-03");
  await expect(answer.getByText("High confidence")).toBeVisible();
});

test("a question the data cannot answer is refused, and a long answer can be stopped", async ({
  page,
}) => {
  await page.goto("/");
  const assistant = page.getByRole("complementary", { name: "Assistant" });
  const input = assistant.getByLabel("Ask about the data");

  await input.fill("What will sales be next year?");
  await input.press("Enter");
  await expect(
    assistant.getByRole("article", { name: "Assistant: no answer given" }),
  ).toContainText("I can't answer that");

  await input.fill("Give me a full summary");
  await input.press("Enter");
  await assistant.getByRole("button", { name: "Stop" }).click();
  await expect(assistant.getByText("Stopped · partial, unchecked")).toBeVisible();
  await expect(assistant.getByRole("button", { name: "Ask", exact: true })).toBeVisible();
});
