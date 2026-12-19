import { convertToModelMessages, toUIMessageStream } from "ai";
import { getState, subscribe } from "../ai/model";
import Agent from "../ai/agent";
import router from "../ai/agent/router";
import type { RippleUIMessage } from "../ai/agent/types";

function handleModelStatus(port: Browser.runtime.Port) {
  const send = (s = getState()) => port.postMessage({ type: "STATE", ...s });
  send();
  const unsub = subscribe(send);
  port.onDisconnect.addListener(unsub);
}

const withSelection = (messages: RippleUIMessage[]) =>
  messages.map((m) => ({
    ...m,
    parts: m.parts.flatMap((p) => {
      if (p.type !== "data-selection") return [p];
      const text = (p.data as { text: string }).text.trim();
      if (!text) return [];
      return [
        {
          type: "text" as const,
          text: `<selected_text>\n${text}\n</selected_text>\n\nYou may need to use read_tab or search_web for more context.`,
        },
      ];
    }),
  }));

function handleChat(port: Browser.runtime.Port) {
  const ac = new AbortController();
  port.onDisconnect.addListener(() => ac.abort());
  port.onMessage.addListener(
    async ({ messages }: { messages: RippleUIMessage[] }) => {
      try {
        await new Promise((resolve) => setTimeout(resolve, 200)); // a brief delay for animation smoothness
        const { task, complexity } = await router(messages);
        const hasFile =
          messages
            .findLast((m) => m.role === "user")
            ?.parts.some((p) => p.type === "file") ?? false;

        const result = await Agent.stream({
          messages: await convertToModelMessages(withSelection(messages)),
          abortSignal: ac.signal,
          options: { task, complexity, hasFile },
        });

        for await (const chunk of toUIMessageStream({
          stream: result.stream,
          sendReasoning: true,
          messageMetadata: ({ part }) => {
            if (part.type === "start" || part.type === "finish") {
              return { task, complexity };
            }
          },
        })) {
          port.postMessage(chunk);
        }
      } catch (e: any) {
        port.postMessage({ type: "error", errorText: e?.message ?? String(e) });
      } finally {
        port.postMessage({ type: "__done" });
      }
    },
  );
}

export default function registerPorts() {
  browser.runtime.onConnect.addListener((port) => {
    if (port.name === "status") return handleModelStatus(port);
    else if (port.name === "chat") return handleChat(port);
  });
}
