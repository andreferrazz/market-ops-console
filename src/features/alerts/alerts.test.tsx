import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { delay, http, HttpResponse } from "msw";
import { Suspense } from "react";
import { expect, test } from "vitest";
import type { SavedRule } from "@/lib/alerts/schema";
import { renderApp } from "@/test/render";
import { server } from "@/test/server";
import { RuleForm } from "./rule-form";
import { RuleList } from "./rule-list";

/*
 * The form as a user meets it: what it refuses, what the preview tells them
 * before saving, and what happens to the list when a save works or fails.
 */

/** An in-memory alerts endpoint. `failWith` makes the next save fail. */
function alertsApi({ failWith }: { failWith?: { status: number; body: object } } = {}) {
  const rules: SavedRule[] = [];
  const received: unknown[] = [];
  server.use(
    http.get("*/api/alerts", () => HttpResponse.json(rules)),
    http.post("*/api/alerts", async ({ request }) => {
      const body = (await request.json()) as SavedRule;
      received.push(body);
      await delay(60);
      if (failWith) return HttpResponse.json(failWith.body, { status: failWith.status });
      const saved = {
        ...body,
        id: `rule-${rules.length + 1}`,
        createdAt: "2026-06-09T00:00:00.000Z",
      };
      rules.push(saved);
      return HttpResponse.json(saved, { status: 201 });
    }),
  );
  return { rules, received };
}

async function openForm() {
  const user = userEvent.setup();
  renderApp(
    <>
      <RuleForm />
      <Suspense fallback={<p>Loading rules</p>}>
        <RuleList />
      </Suspense>
    </>,
  );
  await screen.findByRole("form", { name: "New alert rule" });
  return user;
}

/** Fills in "growth below 0% in Europe", the rule from the brief. */
async function fillEuropeRule(user: ReturnType<typeof userEvent.setup>, name: string) {
  await user.type(screen.getByLabelText("Rule name"), name);
  await user.selectOptions(screen.getByLabelText("Scope"), "region");
  await user.selectOptions(screen.getByLabelText("Region"), "eu");
  await user.selectOptions(screen.getByLabelText("Measure"), "growth");
  await user.clear(screen.getByLabelText("Value"));
  await user.type(screen.getByLabelText("Value"), "0");
  await user.type(screen.getByLabelText("Email address"), "ops@example.com");
}

test("the preview shows which markets a rule would flag, before saving", async () => {
  alertsApi();
  const user = await openForm();
  const preview = within(screen.getByRole("region", { name: /Live preview/ }));

  // The default rule (attainment below 95%) across the portfolio.
  expect(preview.getByText("Would flag 3 of 13 markets")).toBeVisible();

  await fillEuropeRule(user, "Europe shrinking");
  expect(preview.getByText("Would flag 2 of 5 markets")).toBeVisible();
  expect(preview.getAllByRole("listitem").map((li) => li.textContent)).toEqual([
    "Germany · -9.7% on prior year",
    "Spain · -4.6% on prior year",
  ]);

  // A second condition narrows it; "any" would widen it.
  await user.click(screen.getByRole("button", { name: "Add a condition" }));
  const second = within(screen.getByRole("group", { name: "Condition 2" }));
  await user.selectOptions(second.getByLabelText("Measure"), "attainment");
  await user.clear(second.getByLabelText("Value"));
  await user.type(second.getByLabelText("Value"), "95");
  expect(preview.getByText("Would flag 1 of 5 markets")).toBeVisible();
  await user.selectOptions(screen.getByLabelText("Flag a market when"), "any");
  expect(preview.getByText("Would flag 4 of 5 markets")).toBeVisible();
});

test("refuses rules that are incomplete or cannot make sense, field by field", async () => {
  const { received } = alertsApi();
  const user = await openForm();

  await user.click(screen.getByRole("button", { name: "Save rule" }));
  expect(await screen.findByText("Give the rule a name of at least 3 characters")).toBeVisible();
  expect(screen.getByLabelText("Rule name")).toHaveAccessibleDescription(/at least 3 characters/);
  expect(screen.getByLabelText("Rule name")).toBeInvalid();
  expect(screen.getByLabelText("Rule name")).toHaveFocus();
  expect(screen.getByText("Enter an email address")).toBeVisible();

  // The recipient's rule depends on the channel.
  await user.selectOptions(screen.getByLabelText("Send by"), "slack");
  await user.type(screen.getByLabelText("Slack channel"), "market-ops");
  await user.tab();
  expect(await screen.findByText("Enter a channel such as #market-ops")).toBeVisible();

  // A region scope needs a region.
  await user.selectOptions(screen.getByLabelText("Scope"), "region");
  await user.click(screen.getByRole("button", { name: "Save rule" }));
  expect(await screen.findByText("Choose a region")).toBeVisible();

  // "Between" needs an upper bound above the lower one.
  await user.selectOptions(screen.getByLabelText("Comparison"), "between");
  await user.type(screen.getByLabelText("To"), "90");
  await user.tab();
  expect(
    await screen.findByText("The upper bound must be greater than the lower bound"),
  ).toBeVisible();

  // Two conditions that can never both hold.
  await user.selectOptions(screen.getByLabelText("Comparison"), "lt");
  await user.click(screen.getByRole("button", { name: "Add a condition" }));
  const second = within(screen.getByRole("group", { name: "Condition 2" }));
  await user.selectOptions(second.getByLabelText("Measure"), "attainment");
  await user.selectOptions(second.getByLabelText("Comparison"), "gt");
  await user.clear(second.getByLabelText("Value"));
  await user.type(second.getByLabelText("Value"), "100");
  await user.click(screen.getByRole("button", { name: "Save rule" }));
  expect(await screen.findByText("This can never be true together with condition 1")).toBeVisible();

  expect(received).toHaveLength(0);
});

test("a saved rule appears at once and stays when the server confirms it", async () => {
  const { received } = alertsApi();
  const user = await openForm();
  await fillEuropeRule(user, "Europe shrinking");

  await user.click(screen.getByRole("button", { name: "Save rule" }));

  // Optimistic: listed immediately, marked as still saving.
  const rules = within(screen.getByRole("region", { name: "Saved rules" }));
  const row = await rules.findByText("Europe shrinking");
  expect(row.closest("li")).toHaveAttribute("aria-busy", "true");

  await waitFor(() =>
    expect(rules.getByText("Europe shrinking").closest("li")).not.toHaveAttribute(
      "aria-busy",
      "true",
    ),
  );
  expect(
    rules.getByText(/Europe: growth on prior year is below 0% → ops@example.com/),
  ).toBeVisible();
  expect(received).toEqual([
    expect.objectContaining({
      name: "Europe shrinking",
      scopeType: "region",
      scopeId: "eu",
      conditions: [{ metric: "growth", operator: "lt", value: 0 }],
    }),
  ]);
  // The form is ready for the next rule.
  expect(screen.getByLabelText("Rule name")).toHaveValue("");
});

test("a failed save is rolled back and nothing the user typed is lost", async () => {
  alertsApi({ failWith: { status: 500, body: { message: "The alerts service is unavailable." } } });
  const user = await openForm();
  await fillEuropeRule(user, "Europe shrinking");

  await user.click(screen.getByRole("button", { name: "Save rule" }));
  const rules = within(screen.getByRole("region", { name: "Saved rules" }));
  await rules.findByText("Europe shrinking");

  expect(await screen.findByRole("alert")).toHaveTextContent("The alerts service is unavailable.");
  expect(rules.queryByText("Europe shrinking")).not.toBeInTheDocument();
  expect(rules.getByText(/No rules yet/)).toBeVisible();
  expect(screen.getByLabelText("Rule name")).toHaveValue("Europe shrinking");
  expect(screen.getByLabelText("Email address")).toHaveValue("ops@example.com");
});

test("a refusal about one field lands on that field", async () => {
  alertsApi({
    failWith: {
      status: 409,
      body: { message: "A rule with this name already exists", field: "name" },
    },
  });
  const user = await openForm();
  await fillEuropeRule(user, "Europe shrinking");

  await user.click(screen.getByRole("button", { name: "Save rule" }));

  expect(await screen.findByText("A rule with this name already exists")).toBeVisible();
  expect(screen.getByLabelText("Rule name")).toBeInvalid();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});
