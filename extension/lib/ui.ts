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
  const content = message.parts
    .map((part) => {
      if (part.type === "text") return part.text;
      if (part.type === "file" && part.mediaType.startsWith("image"))
        return IMAGE_ATTACHMENT_TEXT;
      return "";
    })
    .join(" ")
    .trim();
  return `${role}: ${content}`;
}

export function getRecentMessages(
  messages: RippleUIMessage[],
  depth = 2,
): string {
  return messages
    .map((message) => getMessageText(message).trim())
    .filter(Boolean)
    .slice(-Math.max(1, depth))
    .reverse()
    .join("\n\n")
    .trim();
}
