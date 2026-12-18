"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  type ReactNode,
} from "react";
import type { AnswerKind, Citation, Confidence } from "@/lib/chat/events";
import { streamAnswer } from "@/lib/chat/stream";

/*
 * The conversation is client state: it exists only in this browser tab and is
 * driven by a stream, so it lives in a reducer rather than the query cache.
 * The provider sits above the pages so following a citation into the dashboard
 * does not lose the thread.
 */

export type TurnStatus = "streaming" | "done" | "stopped" | "error";

export interface Turn {
  id: number;
  question: string;
  text: string;
  status: TurnStatus;
  /** Present once the stream's final event has arrived. */
  result?: { kind: AnswerKind; confidence: Confidence; citations: Citation[] };
  error?: string;
}

type Action =
  | { type: "asked"; id: number; question: string }
  | { type: "token"; id: number; value: string }
  | { type: "done"; id: number; result: NonNullable<Turn["result"]> }
  | { type: "stopped"; id: number }
  | { type: "failed"; id: number; error: string }
  | { type: "removed"; id: number };

function reducer(turns: Turn[], action: Action): Turn[] {
  if (action.type === "asked") {
    return [...turns, { id: action.id, question: action.question, text: "", status: "streaming" }];
  }
  if (action.type === "removed") return turns.filter((turn) => turn.id !== action.id);
  return turns.map((turn) => {
    // Late events for a turn that already ended (stopped, failed) are ignored.
    if (turn.id !== action.id || turn.status !== "streaming") return turn;
    switch (action.type) {
      case "token":
        return { ...turn, text: turn.text + action.value };
      case "done":
        return { ...turn, status: "done", result: action.result };
      case "stopped":
        return { ...turn, status: "stopped" };
      case "failed":
        return { ...turn, status: "error", error: action.error };
    }
  });
}

interface Chat {
  turns: Turn[];
  isStreaming: boolean;
  ask: (question: string) => void;
  stop: () => void;
  /** Drops a failed or stopped turn and asks its question again. */
  retry: (id: number) => void;
  discard: (id: number) => void;
}

const ChatContext = createContext<Chat | null>(null);

const UNREACHABLE = "The assistant could not be reached. Check your connection and try again.";

export function ChatProvider({ children }: { children: ReactNode }) {
  const [turns, dispatch] = useReducer(reducer, []);
  const nextId = useRef(1);
  const active = useRef<{ id: number; controller: AbortController } | null>(null);

  const ask = useCallback((raw: string) => {
    const question = raw.trim();
    if (!question || active.current) return;
    const id = nextId.current++;
    const controller = new AbortController();
    active.current = { id, controller };
    dispatch({ type: "asked", id, question });

    void (async () => {
      try {
        for await (const event of streamAnswer(question, controller.signal)) {
          if (event.type === "token") dispatch({ type: "token", id, value: event.value });
          else if (event.type === "error") dispatch({ type: "failed", id, error: event.message });
          else dispatch({ type: "done", id, result: event });
        }
        // A stream that ends without a final event is a broken answer, not a short one.
        dispatch({ type: "failed", id, error: "The answer was cut off before it finished." });
      } catch (error) {
        if (controller.signal.aborted) dispatch({ type: "stopped", id });
        else {
          console.error("Assistant stream failed", error);
          dispatch({ type: "failed", id, error: UNREACHABLE });
        }
      } finally {
        if (active.current?.id === id) active.current = null;
      }
    })();
  }, []);

  const stop = useCallback(() => {
    const current = active.current;
    if (!current) return;
    current.controller.abort();
    active.current = null;
    dispatch({ type: "stopped", id: current.id });
  }, []);

  const discard = useCallback((id: number) => dispatch({ type: "removed", id }), []);

  const turnsRef = useRef(turns);
  useEffect(() => {
    turnsRef.current = turns;
  }, [turns]);
  const retry = useCallback(
    (id: number) => {
      const turn = turnsRef.current.find((t) => t.id === id);
      if (!turn) return;
      dispatch({ type: "removed", id });
      ask(turn.question);
    },
    [ask],
  );

  // Leaving the app mid-answer should not keep a request open.
  useEffect(() => () => active.current?.controller.abort(), []);

  const isStreaming = turns.at(-1)?.status === "streaming";
  const value = useMemo(
    () => ({ turns, isStreaming, ask, stop, retry, discard }),
    [turns, isStreaming, ask, stop, retry, discard],
  );
  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}

export function useChat(): Chat {
  const chat = useContext(ChatContext);
  if (!chat) throw new Error("useChat must be used inside <ChatProvider>");
  return chat;
}
