import { chatRequestSchema, type ChatEvent } from "@/lib/chat/events";
import { pickFixture } from "@/lib/chat/fixtures.server";

/*
 * The mock assistant from the starter pack, with types. It matches the
 * question to a canned answer and streams it as Server-Sent Events. There is
 * no model behind it and there should not be: the brief is about the surface.
 */

const TOKEN_DELAY_MS = 35;
const encoder = new TextEncoder();
const frame = (event: ChatEvent) => encoder.encode(`data: ${JSON.stringify(event)}\n\n`);

export async function POST(request: Request) {
  const body = chatRequestSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return Response.json({ message: "Send a question of 1 to 500 characters." }, { status: 400 });
  }
  const fixture = pickFixture(body.data.question);

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      if (fixture.kind === "error") {
        controller.enqueue(
          frame({ type: "error", message: fixture.error ?? "Something went wrong." }),
        );
        controller.close();
        return;
      }
      for (const value of fixture.answer.text.match(/\S+\s*/g) ?? []) {
        // The reader went away (Stop, or a closed tab): stop producing.
        if (request.signal.aborted) return;
        controller.enqueue(frame({ type: "token", value }));
        await new Promise((resolve) => setTimeout(resolve, TOKEN_DELAY_MS));
      }
      controller.enqueue(
        frame({
          type: "done",
          kind: fixture.kind,
          citations: fixture.answer.citations,
          confidence: fixture.answer.confidence,
        }),
      );
      controller.close();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      // Stops reverse proxies from buffering the stream into one lump.
      "X-Accel-Buffering": "no",
    },
  });
}
