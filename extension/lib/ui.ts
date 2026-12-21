import type { RippleUIMessage } from "@/lib/ai/agent/types";

// Group messages by turn
type Turn = { id: string; messages: RippleUIMessage[] };

export const groupByTurn = (messages: RippleUIMessage[]): Turn[] => {
  const turns: Turn[] = [];

  for (const message of messages) {
    if (message.role === "user" || turns.length === 0) {
      turns.push({ id: message.id, messages: [message] });
    } else {
      turns[turns.length - 1]?.messages.push(message);
    }
  }

  return turns;
};

const IMAGE_ATTACHMENT_TEXT =
  "I have provided an image attachment. Analyze it thoroughly.";

function getMessageText(message: RippleUIMessage): string {
  const role = message.role;
  let content = message.parts
    .map((part) => {
      if (part.type === "text") return part.text;
      if (part.type === "file" && part.mediaType.startsWith("image"))
        return IMAGE_ATTACHMENT_TEXT;
      return "";
    })
    .join(" ")
    .trim();

  if (role === "assistant") content = content.slice(-100);
  return `${role}: ${content}`;
}

export function getRecentMessages(
  messages: RippleUIMessage[],
  depth = 2,
): string {
  return messages
    .slice(-Math.max(1, depth))
    .map(getMessageText)
    .reverse()
    .join("\n");
}

export const withSelection = (messages: RippleUIMessage[]) =>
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
