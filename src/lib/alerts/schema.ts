import { z } from "zod";

/**
 * An alert rule: "tell someone when markets in this scope meet these
 * conditions". One schema validates the form in the browser and the request on
 * the server, so the two cannot disagree about what a valid rule is.
 */

export const METRICS = ["attainment", "growth", "revenue", "share"] as const;
export const OPERATORS = ["lt", "gt", "between"] as const;
export const SCOPE_TYPES = ["portfolio", "region", "market"] as const;
export const CHANNELS = ["email", "slack"] as const;
export const SEVERITIES = ["info", "warning", "critical"] as const;
export const MAX_CONDITIONS = 4;

export type Metric = (typeof METRICS)[number];
export type Operator = (typeof OPERATORS)[number];

export const METRIC_LABEL: Record<Metric, string> = {
  attainment: "Forecast attainment (%)",
  growth: "Growth on prior year (%)",
  revenue: "Revenue (USD)",
  share: "Market share (%)",
};
export const OPERATOR_LABEL: Record<Operator, string> = {
  lt: "is below",
  gt: "is above",
  between: "is between",
};

const number = z.number({ error: "Enter a number" });

const conditionSchema = z
  .object({
    metric: z.enum(METRICS),
    operator: z.enum(OPERATORS),
    value: number,
    /** Upper bound, only for "between". */
    valueTo: number.optional(),
  })
  .superRefine((condition, ctx) => {
    if (condition.metric !== "growth" && condition.value < 0) {
      ctx.addIssue({ code: "custom", path: ["value"], message: "This measure cannot be negative" });
    }
    if (condition.operator !== "between") return;
    if (condition.valueTo === undefined) {
      ctx.addIssue({ code: "custom", path: ["valueTo"], message: "Enter the upper bound" });
    } else if (condition.valueTo <= condition.value) {
      ctx.addIssue({
        code: "custom",
        path: ["valueTo"],
        message: "The upper bound must be greater than the lower bound",
      });
    }
  });

export type Condition = z.infer<typeof conditionSchema>;

/** The open interval of values a condition accepts. */
export function rangeOf(condition: Condition): [number, number] {
  if (condition.operator === "lt") return [-Infinity, condition.value];
  if (condition.operator === "gt") return [condition.value, Infinity];
  return [condition.value, condition.valueTo ?? condition.value];
}

export const alertRuleSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(3, "Give the rule a name of at least 3 characters")
      .max(60, "Keep the name under 60 characters"),
    scopeType: z.enum(SCOPE_TYPES),
    /** A region or market id; empty for the whole portfolio. */
    scopeId: z.string(),
    match: z.enum(["all", "any"]),
    conditions: z
      .array(conditionSchema)
      .min(1, "Add at least one condition")
      .max(MAX_CONDITIONS, `A rule can have at most ${MAX_CONDITIONS} conditions`),
    severity: z.enum(SEVERITIES),
    channel: z.enum(CHANNELS),
    recipient: z.string().trim(),
  })
  .superRefine((rule, ctx) => {
    if (rule.scopeType !== "portfolio" && !rule.scopeId) {
      ctx.addIssue({ code: "custom", path: ["scopeId"], message: `Choose a ${rule.scopeType}` });
    }

    if (rule.channel === "email" && !z.email().safeParse(rule.recipient).success) {
      ctx.addIssue({ code: "custom", path: ["recipient"], message: "Enter an email address" });
    }
    if (rule.channel === "slack" && !/^#[a-z0-9][a-z0-9_-]{0,78}$/.test(rule.recipient)) {
      ctx.addIssue({
        code: "custom",
        path: ["recipient"],
        message: "Enter a channel such as #market-ops",
      });
    }

    // When every condition must hold, two conditions on one measure whose
    // ranges do not overlap can never both be true: the rule would never fire.
    if (rule.match === "all") {
      rule.conditions.forEach((condition, i) => {
        const clash = rule.conditions.findIndex((other, j) => {
          if (j >= i || other.metric !== condition.metric) return false;
          const [a0, a1] = rangeOf(other);
          const [b0, b1] = rangeOf(condition);
          return Math.max(a0, b0) >= Math.min(a1, b1);
        });
        if (clash !== -1) {
          ctx.addIssue({
            code: "custom",
            path: ["conditions", i, "value"],
            message: `This can never be true together with condition ${clash + 1}`,
          });
        }
      });
    }
  });

export type AlertRuleInput = z.infer<typeof alertRuleSchema>;

export const savedRuleSchema = alertRuleSchema.and(
  z.object({ id: z.string(), createdAt: z.string() }),
);
export type SavedRule = z.infer<typeof savedRuleSchema>;

/** What the server sends back when it refuses a rule. */
export const saveErrorSchema = z.object({
  message: z.string(),
  /** Set when the problem belongs to one field. */
  field: z.string().optional(),
});

export const DEFAULT_RULE: AlertRuleInput = {
  name: "",
  scopeType: "portfolio",
  scopeId: "",
  match: "all",
  conditions: [{ metric: "attainment", operator: "lt", value: 95 }],
  severity: "warning",
  channel: "email",
  recipient: "",
};
