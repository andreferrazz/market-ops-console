import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { expect, test } from "vitest";
import type { ChatEvent } from "@/lib/chat/events";
import { renderApp } from "@/test/render";
import { server } from "@/test/server";
import { AssistantPanel } from "./assistant-panel";
import { ChatProvider } from "./chat-provider";

/*
 * The assistant against a scripted stream: what the user sees while it
 * arrives, when it completes, when they stop it and when it fails. The stream
 * is real bytes over a real fetch, cut into network chunks the test chooses.
 */

const encoder = new TextEncoder();
const sse = (events: ChatEvent[]) => events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join("");

/**
 * Serves `/api/chat` from the given byte chunks. `hold` pauses the stream after
 * them until `release()` is called, then sends `rest` and closes.
 */
function streamChat(chunks: string[], { hold = false, rest = [] as string[] } = {}) {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  server.use(
    http.post("*/api/chat", ({ request }) => {
      const body = new ReadableStream<Uint8Array>({
        async start(controller) {
          request.signal.addEventListener("abort", () => controller.error(new Error("aborted")));
          for (const chunk of chunks) {
            controller.enqueue(encoder.encode(chunk));
            await new Promise((resolve) => setTimeout(resolve, 5));
          }
          if (hold) await held;
          if (request.signal.aborted) return;
          for (const chunk of rest) controller.enqueue(encoder.encode(chunk));
          controller.close();
        },
      });
      return new HttpResponse(body, { headers: { "Content-Type": "text/event-stream" } });
    }),
  );
  return { release };
}

async function ask(question: string) {
  const user = userEvent.setup();
  renderApp(
    <ChatProvider>
      <AssistantPanel />
    </ChatProvider>,
  );
  await user.type(await screen.findByLabelText("Ask about the data"), `${question}{Enter}`);
  return user;
}

const germanyAnswer: ChatEvent[] = [
  { type: "token", value: "Germany's revenue fell, " },
  { type: "token", value: "worst in March." },
  {
    type: "done",
    kind: "normal",
    confidence: "high",
    citations: [
      { marketId: "de", period: "2026-03", label: "the model's own label" },
      { marketId: "de", productId: "veltrix", period: "2026-03" },
      { marketId: "atlantis", period: "2026-03" },
    ],
  },
];

test("streams the answer, then shows confidence and sources checked against the data", async () => {
  const { release } = streamChat([sse(germanyAnswer.slice(0, 1))], {
    hold: true,
    rest: [sse(germanyAnswer.slice(1))],
  });
  await ask("Why did Germany dip?");

  // Mid-stream: partial text, a way to stop, and no claim of being checked.
  const answer = await screen.findByRole("article", { name: /AI-generated/ });
  await within(answer).findByText(/Germany's revenue fell,/);
  expect(answer).toHaveAttribute("aria-busy", "true");
  expect(within(answer).getByText(/confidence pending/)).toBeVisible();
  expect(screen.getByRole("button", { name: "Stop" })).toBeVisible();
  expect(screen.queryByRole("region", { name: "Sources" })).not.toBeInTheDocument();

  release();

  const done = await screen.findByRole("article", { name: /AI-generated/, busy: false });
  await within(done).findByText("High confidence");
  const sources = within(done).getByRole("region", { name: "Sources" });

  // Labels, figures and links come from the dataset, not from the model's label.
  const march = within(sources).getByRole("link", { name: /^1 ?Germany · Mar 2026/ });
  expect(march).toHaveAttribute("href", "/eu/de?period=2026-03");
  expect(march).toHaveTextContent("$1.21M");
  expect(within(sources).getByRole("link", { name: /Veltrix in Germany/ })).toHaveAttribute(
    "href",
    "/eu/de/veltrix?period=2026-03",
  );
  expect(within(sources).queryByText(/the model's own label/)).not.toBeInTheDocument();
  // A citation that points at nothing is reported, not dropped.
  expect(within(sources).getByText(/1 cited source is not in the dataset/)).toBeVisible();
  // The first mention in the text carries its source number.
  expect(within(done).getByRole("link", { name: "Source 1: Germany · Mar 2026" })).toBeVisible();
});

test("parses events that arrive split across network chunks", async () => {
  const bytes = sse(germanyAnswer);
  // 7-byte pieces: every event, and several multi-byte boundaries, straddle a chunk.
  streamChat(bytes.match(/[\s\S]{1,7}/g) ?? []);
  await ask("Why did Germany dip?");

  const done = await screen.findByRole("article", { name: /AI-generated/, busy: false });
  expect(within(done).getByText(/Germany's revenue fell, worst in March\./)).toBeVisible();
  expect(within(done).getByText("High confidence")).toBeVisible();
});

test("stopping keeps the partial text and marks it unchecked", async () => {
  streamChat([sse(germanyAnswer.slice(0, 1))], { hold: true });
  const user = await ask("Why did Germany dip?");
  await screen.findByText(/Germany's revenue fell,/);

  await user.click(screen.getByRole("button", { name: "Stop" }));

  expect(await screen.findByText("Stopped · partial, unchecked")).toBeVisible();
  expect(screen.getByText(/Germany's revenue fell,/)).toBeVisible();
  expect(screen.queryByRole("region", { name: "Sources" })).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Ask" })).toBeInTheDocument();
});

test("an error event shows the failure and lets the user try again", async () => {
  streamChat([sse([{ type: "error", message: "The model service timed out." }])]);
  const user = await ask("force error");

  const alert = await screen.findByRole("alert");
  expect(alert).toHaveTextContent("The model service timed out.");
  expect(screen.queryByRole("article")).not.toBeInTheDocument();

  streamChat([sse(germanyAnswer)]);
  await user.click(within(alert).getByRole("button", { name: "Try again" }));
  await screen.findByText("High confidence");
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

test("low confidence and refusals look different from a confident answer", async () => {
  streamChat([
    sse([
      { type: "token", value: "I can't answer that." },
      { type: "done", kind: "abstain", confidence: "low", citations: [] },
    ]),
  ]);
  const user = await ask("What will sales be next year?");

  const refusal = await screen.findByRole("article", { name: "Assistant: no answer given" });
  expect(within(refusal).getByText(/Data on hand: Jun 2024 to May 2026/)).toBeVisible();
  expect(within(refusal).queryByText(/confidence/i)).not.toBeInTheDocument();

  streamChat([
    sse([
      { type: "token", value: "Germany is the largest contributor." },
      { type: "done", kind: "low_confidence", confidence: "low", citations: [{ marketId: "de" }] },
    ]),
  ]);
  await user.type(screen.getByLabelText("Ask about the data"), "What drives the miss?{Enter}");

  await screen.findByText("Low confidence");
  expect(screen.getByText(/Treat this as directional/)).toBeVisible();
  await waitFor(() =>
    expect(screen.getByRole("status")).toHaveTextContent(
      /Answer complete, low confidence, 1 sources/,
    ),
  );
});
