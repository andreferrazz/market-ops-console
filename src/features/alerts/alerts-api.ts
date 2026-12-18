import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import {
  saveErrorSchema,
  savedRuleSchema,
  type AlertRuleInput,
  type SavedRule,
} from "@/lib/alerts/schema";

export const alertsQuery = queryOptions({
  queryKey: ["alerts"],
  queryFn: async (): Promise<SavedRule[]> => {
    const response = await fetch("/api/alerts");
    if (!response.ok) throw new Error(`Could not load the rules (status ${response.status}).`);
    return z.array(savedRuleSchema).parse(await response.json());
  },
});

/** A refusal from the server, with the field it concerns when there is one. */
export class SaveError extends Error {
  constructor(
    message: string,
    readonly field?: string,
  ) {
    super(message);
  }
}

async function saveRule(rule: AlertRuleInput): Promise<SavedRule> {
  const response = await fetch("/api/alerts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(rule),
  });
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const error = saveErrorSchema.safeParse(body);
    throw new SaveError(
      error.success ? error.data.message : "The rule could not be saved.",
      error.success ? error.data.field : undefined,
    );
  }
  return savedRuleSchema.parse(body);
}

/** A rule shown in the list before the server has confirmed it. */
export type ListedRule = SavedRule & { pending?: boolean };

/**
 * Saves a rule optimistically: it appears in the list at once, marked as
 * saving. If the server refuses, the list goes back to exactly what it was.
 */
export function useSaveRule() {
  const queryClient = useQueryClient();
  const key = alertsQuery.queryKey;
  return useMutation({
    mutationFn: saveRule,
    onMutate: async (rule) => {
      // A refetch landing mid-save would overwrite the optimistic row.
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData(key);
      const optimistic: ListedRule = {
        ...rule,
        id: `pending-${Date.now()}`,
        createdAt: new Date().toISOString(),
        pending: true,
      };
      queryClient.setQueryData(key, (rules) => [...(rules ?? []), optimistic]);
      return { previous };
    },
    onError: (_error, _rule, context) => {
      queryClient.setQueryData(key, context?.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  });
}
