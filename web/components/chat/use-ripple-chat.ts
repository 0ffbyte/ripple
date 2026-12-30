import { useState } from "react";
import { useMockChat, useMockModelStatus } from "@/lib/ai/mock-chat";
import type { FileAttachment } from "./composer";

export function useRippleChat({
  selection = "",
  onFinish,
}: {
  selection?: string;
  onFinish?: () => void;
} = {}) {
  const { messages, sendMessage, status, stop } = useMockChat({ onFinish });
  const { progress, phase } = useMockModelStatus();
  const [input, setInput] = useState("");
  const [attachment, setAttachment] = useState<FileAttachment | null>(null);
  const [hasSelection, setHasSelection] = useState(!!selection.trim());

  const busy = status === "submitted" || status === "streaming";
  const hasMessages = messages.length > 0;

  function handleSend() {
    if (busy) {
      stop();
      return false;
    }

    const text = input.trim();
    const canSend = (text || attachment) && phase !== "loading";
    if (!canSend) return false;

    sendMessage({
      parts: [
        ...(hasSelection
          ? [
              {
                type: "data-selection" as const,
                data: { text: selection.trim() },
              },
            ]
          : []),
        ...(attachment
          ? [
              {
                type: "file" as const,
                mediaType: attachment.mediaType,
                filename: attachment.filename,
                url: attachment.url,
              },
            ]
          : []),
        ...(text ? [{ type: "text" as const, text }] : []),
      ],
    });

    setInput("");
    setAttachment(null);
    setHasSelection(false);
    return true;
  }

  return {
    messages,
    status,
    progress,
    phase,
    input,
    setInput,
    attachment,
    setAttachment,
    hasSelection,
    hasMessages,
    handleSend,
  };
}
