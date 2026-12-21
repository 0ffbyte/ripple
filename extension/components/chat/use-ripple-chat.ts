import { useChat } from "@ai-sdk/react";
import { useState } from "react";
import { portTransport } from "@/lib/ai/transport";
import type { RippleUIMessage } from "@/lib/ai/agent/types";
import { useModelStatus } from "@/entrypoints/popup/App";
import type { FileAttachment } from "./composer";

export function useRippleChat({
  selection = "",
  onFinish,
}: {
  selection?: string;
  onFinish?: () => void;
} = {}) {
  const { messages, sendMessage, status, stop } = useChat<RippleUIMessage>({
    transport: portTransport,
    onFinish,
  });
  const { progress, phase } = useModelStatus();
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
