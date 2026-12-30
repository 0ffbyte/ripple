import { generateId, type ChatStatus } from "ai";
import { useEffect, useRef, useState } from "react";
import type { RipplePart, RippleUIMessage } from "./agent/types";
import {
  completedStep,
  MOCK_HISTORY,
  pickScenario,
  type MockScenario,
} from "./mock-scenarios";

// Flip these to test the setup screen or start with a filled thread.
const SIMULATE_SETUP = false;
const PRELOAD_HISTORY = false;

const TIMING = {
  routeMs: 400,
  loaderMs: 1400,
  tokenMs: 35,
  toolInputMs: 250,
  toolMs: 1000,
  setupTickMs: 120,
};

type Frame = { delayMs: number; parts: RipplePart[] };

function* streamText(
  type: "text" | "reasoning",
  text: string,
  before: RipplePart[],
): Generator<Frame> {
  const tokens = text.match(/\s*\S+\s*/g) ?? [text];
  let streamed = "";
  for (const token of tokens) {
    streamed += token;
    yield {
      delayMs: TIMING.tokenMs,
      parts: [...before, { type, text: streamed, state: "streaming" }],
    };
  }
}

function* streamScenario(
  scenario: MockScenario,
  messageId: string,
): Generator<Frame> {
  let parts: RipplePart[] = [{ type: "step-start" }];
  yield { delayMs: TIMING.loaderMs, parts };

  for (const [i, step] of scenario.steps.entries()) {
    if (step.kind === "reasoning") {
      yield* streamText("reasoning", step.text, parts);
    } else {
      const base = {
        type: `tool-${step.name}` as const,
        toolCallId: `${messageId}-${i}`,
      };
      yield {
        delayMs: TIMING.tokenMs,
        parts: [...parts, { ...base, state: "input-streaming" }],
      };
      yield {
        delayMs: TIMING.toolInputMs,
        parts: [
          ...parts,
          { ...base, state: "input-available", input: step.input },
        ],
      };
    }

    parts = [...parts, completedStep(step, `${messageId}-${i}`)];
    yield {
      delayMs:
        step.kind === "tool" ? (step.durationMs ?? TIMING.toolMs) : 300,
      parts,
    };
  }

  yield* streamText("text", scenario.answer, parts);
  yield {
    delayMs: TIMING.tokenMs,
    parts: [...parts, { type: "text", text: scenario.answer, state: "done" }],
  };
}

function wait(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve) => {
    const id = setTimeout(resolve, ms);
    signal.addEventListener(
      "abort",
      () => {
        clearTimeout(id);
        resolve();
      },
      { once: true },
    );
  });
}

// Settle anything left mid-stream so the trace and caret stop animating.
function settle(part: RipplePart): RipplePart {
  if ((part.type === "text" || part.type === "reasoning") && part.state) {
    return { ...part, state: "done" };
  }
  if (
    "toolCallId" in part &&
    (part.state === "input-streaming" || part.state === "input-available")
  ) {
    return {
      type: part.type,
      toolCallId: part.toolCallId,
      input: part.input,
      state: "output-error",
      errorText: "Stopped",
    } as RipplePart;
  }
  return part;
}

// Stand-in for useChat from @ai-sdk/react, backed by scripted replies.
export function useMockChat({ onFinish }: { onFinish?: () => void } = {}) {
  const [messages, setMessages] = useState<RippleUIMessage[]>(
    PRELOAD_HISTORY ? MOCK_HISTORY : [],
  );
  const [status, setStatus] = useState<ChatStatus>("ready");
  const controllerRef = useRef<AbortController | null>(null);
  const turnRef = useRef(0);
  const onFinishRef = useRef(onFinish);

  useEffect(() => {
    onFinishRef.current = onFinish;
  }, [onFinish]);

  useEffect(() => {
    return () => controllerRef.current?.abort();
  }, []);

  async function sendMessage({ parts }: { parts: RipplePart[] }) {
    const controller = new AbortController();
    const { signal } = controller;
    controllerRef.current = controller;

    const scenario = pickScenario(parts, turnRef.current++);
    const reply: RippleUIMessage = {
      id: generateId(),
      role: "assistant",
      metadata: { task: scenario.task, complexity: scenario.complexity },
      parts: [],
    };
    const write = (next: RipplePart[]) => {
      reply.parts = next;
      const snapshot = { ...reply };
      setMessages((prev) => [
        ...prev.filter((m) => m.id !== reply.id),
        snapshot,
      ]);
    };

    setMessages((prev) => [...prev, { id: generateId(), role: "user", parts }]);
    setStatus("submitted");

    await wait(TIMING.routeMs, signal);
    if (!signal.aborted) write([]);

    for (const frame of streamScenario(scenario, reply.id)) {
      if (signal.aborted) break;
      await wait(frame.delayMs, signal);
      if (signal.aborted) break;
      setStatus("streaming");
      write(frame.parts);
    }

    if (signal.aborted && reply.parts.length > 0) {
      write(reply.parts.map(settle));
    }
    controllerRef.current = null;
    setStatus("ready");
    onFinishRef.current?.();
  }

  function stop() {
    controllerRef.current?.abort();
  }

  return { messages, sendMessage, status, stop };
}

type ModelState = {
  phase: "idle" | "loading" | "ready" | "error";
  progress: number;
};

// Stand-in for useModelStatus from the extension popup.
export function useMockModelStatus(): ModelState {
  const [state, setState] = useState<ModelState>(
    SIMULATE_SETUP
      ? { phase: "loading", progress: 0 }
      : { phase: "ready", progress: 100 },
  );

  useEffect(() => {
    if (!SIMULATE_SETUP) return;

    let progress = 0;
    const id = setInterval(() => {
      progress = Math.min(100, progress + 2);
      if (progress < 100) {
        setState({ phase: "loading", progress });
        return;
      }
      clearInterval(id);
      setState({ phase: "ready", progress });
    }, TIMING.setupTickMs);
    return () => clearInterval(id);
  }, []);

  return state;
}
