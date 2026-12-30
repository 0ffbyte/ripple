import type { AssistantModelMessage, ModelMessage } from "ai";
import { compact, type CompactOptions } from "@/lib/text";

// Follow-ups usually refer to the latest reply, so it keeps more.
const LATEST_REPLY: CompactOptions = {
  maxChars: 1500,
  maxRegions: 3,
  bias: 0.7,
};

// A revision needs the whole draft, whichever task the router picks.
const LATEST_DRAFT: CompactOptions = { ...LATEST_REPLY, maxChars: 6000 };

const OLDER_REPLY: CompactOptions = {
  maxChars: 600,
  maxRegions: 2,
  bias: 0.7,
};

export function compactHistory(messages: ModelMessage[]): ModelMessage[] {
  const latestIndex = messages.findLastIndex((m) => m.role === "assistant");

  return messages.map((message, index) => {
    if (message.role !== "assistant") return message;

    const options =
      index === latestIndex ? getLatestReplyOptions(message) : OLDER_REPLY;
    return compactReply(message, options);
  });
}

function getLatestReplyOptions({ content }: AssistantModelMessage) {
  const text =
    typeof content === "string"
      ? content
      : content.map((part) => (part.type === "text" ? part.text : "")).join("");

  return text.includes("<draft") ? LATEST_DRAFT : LATEST_REPLY;
}

function compactReply(
  message: AssistantModelMessage,
  options: CompactOptions,
): AssistantModelMessage {
  if (typeof message.content === "string") {
    return { ...message, content: compact(message.content, options) };
  }

  return {
    ...message,
    content: message.content.map((part) =>
      part.type === "text"
        ? { ...part, text: compact(part.text, options) }
        : part,
    ),
  };
}
