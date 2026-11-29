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

function messageText(message: RippleUIMessage): string {
  return message.parts
    .map((part) => (part.type === "text" ? part.text : ""))
    .join(" ")
    .trim();
}

export function getTurn(messages: RippleUIMessage[], depth = 2): string {
  return groupByTurn(messages)
    .slice(-Math.max(1, depth))
    .map((turn) =>
      turn.messages
        .map((message) => messageText(message))
        .filter(Boolean)
        .join("\n"),
    )
    .filter(Boolean)
    .join("\n\n");
}
