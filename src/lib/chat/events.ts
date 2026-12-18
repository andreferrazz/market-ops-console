import { z } from "zod";
import { periodSchema } from "@/lib/data/schema";

/**
 * The streaming contract from docs/CONTRACT.md as types. The server builds its
 * events from these schemas and the browser validates every event it receives
 * against them, so both ends fail loudly if the contract drifts.
 */

export const citationSchema = z.object({
  marketId: z.string().optional(),
  regionId: z.string().optional(),
  productId: z.string().optional(),
  period: periodSchema.optional(),
  label: z.string().optional(),
});

export const answerKindSchema = z.enum(["normal", "low_confidence", "abstain", "error"]);
export const confidenceSchema = z.enum(["high", "medium", "low"]);

export const chatEventSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("token"), value: z.string() }),
  z.object({
    type: z.literal("done"),
    kind: answerKindSchema,
    citations: z.array(citationSchema),
    confidence: confidenceSchema,
  }),
  z.object({ type: z.literal("error"), message: z.string() }),
]);

export const chatRequestSchema = z.object({ question: z.string().trim().min(1).max(500) });

export type Citation = z.infer<typeof citationSchema>;
export type AnswerKind = z.infer<typeof answerKindSchema>;
export type Confidence = z.infer<typeof confidenceSchema>;
export type ChatEvent = z.infer<typeof chatEventSchema>;
export type ChatRequest = z.infer<typeof chatRequestSchema>;
