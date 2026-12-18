import { alertRuleSchema, type SavedRule } from "@/lib/alerts/schema";

/*
 * A mock, like the chat route: rules live in this process's memory and vanish
 * on restart. It behaves like a real endpoint where it matters to the UI: it
 * is slow, it re-validates, it rejects duplicate names, and it can fail.
 * Put "fail" in a rule's name to get a 500.
 */

const rules: SavedRule[] = [
  {
    id: "seed-1",
    createdAt: "2026-06-01T09:00:00.000Z",
    name: "Attainment under 95%",
    scopeType: "portfolio",
    scopeId: "",
    match: "all",
    conditions: [{ metric: "attainment", operator: "lt", value: 95 }],
    severity: "warning",
    channel: "slack",
    recipient: "#market-ops",
  },
];

const LATENCY_MS = 700;
const wait = () => new Promise((resolve) => setTimeout(resolve, LATENCY_MS));

export const dynamic = "force-dynamic";

export function GET() {
  return Response.json(rules);
}

export async function POST(request: Request) {
  const parsed = alertRuleSchema.safeParse(await request.json().catch(() => null));
  await wait();
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return Response.json(
      { message: issue?.message ?? "The rule is not valid.", field: issue?.path.join(".") },
      { status: 400 },
    );
  }
  const rule = parsed.data;
  if (/fail/i.test(rule.name)) {
    return Response.json(
      { message: "The alerts service is unavailable. Your rule was not saved." },
      { status: 500 },
    );
  }
  if (rules.some((r) => r.name.toLowerCase() === rule.name.toLowerCase())) {
    return Response.json(
      { message: "A rule with this name already exists", field: "name" },
      { status: 409 },
    );
  }
  const saved: SavedRule = {
    ...rule,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
  };
  rules.push(saved);
  return Response.json(saved, { status: 201 });
}
