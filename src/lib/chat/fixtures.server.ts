import "server-only";
import { z } from "zod";
import raw from "@/data/fixtures.json";
import { answerKindSchema, citationSchema, confidenceSchema } from "./events";

const fixtureSchema = z.object({
  id: z.string(),
  keywords: z.array(z.string()).optional(),
  kind: answerKindSchema,
  answer: z.object({
    text: z.string(),
    citations: z.array(citationSchema),
    confidence: confidenceSchema,
  }),
  error: z.string().optional(),
});

const fixturesSchema = z.object({ default: fixtureSchema, fixtures: z.array(fixtureSchema) });

export type Fixture = z.infer<typeof fixtureSchema>;

const { default: fallback, fixtures } = fixturesSchema.parse(raw);

/** First fixture with a keyword inside the question wins; otherwise the default. */
export function pickFixture(question: string): Fixture {
  const q = question.toLowerCase();
  return fixtures.find((f) => (f.keywords ?? []).some((k) => q.includes(k))) ?? fallback;
}
