import { chatEventSchema, type ChatEvent } from "./events";

/**
 * Asks a question and yields the answer's events as they arrive.
 *
 * `EventSource` cannot POST, so this reads the response body itself. Network
 * chunks do not line up with events, so bytes are buffered until a blank line
 * closes an event. Anything that is not a valid event throws: a half-understood
 * answer is worse than an error state.
 */
export async function* streamAnswer(
  question: string,
  signal: AbortSignal,
): AsyncGenerator<ChatEvent, void, void> {
  const response = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
    body: JSON.stringify({ question }),
    signal,
  });
  if (!response.ok || !response.body) {
    throw new Error(`The assistant service answered with status ${response.status}.`);
  }

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += value;
      let boundary: number;
      while ((boundary = buffer.indexOf("\n\n")) !== -1) {
        const block = buffer.slice(0, boundary);
        buffer = buffer.slice(boundary + 2);
        const event = parseEvent(block);
        if (event) yield event;
      }
    }
  } finally {
    reader.releaseLock();
  }
}

function parseEvent(block: string): ChatEvent | null {
  const data = block
    .split("\n")
    .filter((line) => line.startsWith("data:"))
    .map((line) => line.slice(5).trimStart())
    .join("\n");
  if (!data) return null; // comments and keep-alives
  return chatEventSchema.parse(JSON.parse(data));
}
