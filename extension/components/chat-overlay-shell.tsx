import { motion, useMotionValue, useSpring } from "motion/react";
import { useChat } from "@ai-sdk/react";
import { portTransport } from "@/lib/ai/transport";
import { useEffect, useState } from "react";
import { unlockAudio } from "@/lib/audio";
import Thread from "./thread";
import Surface from "./surface";
import Composer, { type FileAttachment } from "./chat/composer";
import type { RippleUIMessage } from "@/lib/ai/agent/types";
import { playTraceCue } from "@/lib/audio";

export default function ChatOverlayShell({
  selection,
  closing = false,
  onClosed,
}: {
  selection: string;
  closing?: boolean;
  onClosed?: () => void;
}) {
  const { messages, sendMessage, status, stop } = useChat<RippleUIMessage>({
    transport: portTransport,
    onFinish: () => threadCollapsed && playTraceCue("done"),
  });

  // Composer input
  const [input, setInput] = useState("");
  const [attachment, setAttachment] = useState<FileAttachment | null>(null);
  const [hasSelection, setHasSelection] = useState(!!selection.trim());

  // Thread resize
  const [threadCollapsed, setThreadCollapsed] = useState(false);
  const virtual = useMotionValue(MIN);
  const height = useSpring(MIN, { stiffness: 600, damping: 30 });

  // Collapse thread on scroll
  useEffect(() => {
    const collapseThread = () => setThreadCollapsed(true);
    window.addEventListener("scroll", collapseThread, { passive: true });
    return () => window.removeEventListener("scroll", collapseThread);
  }, []);

  // Unmount after the exit animation
  useEffect(() => {
    if (!closing || !onClosed) return;
    const id = setTimeout(onClosed, 200);
    return () => clearTimeout(id);
  }, [closing, onClosed]);

  // Inference status
  const busy = status === "submitted" || status === "streaming";
  const hasMessages = messages.length > 0;

  // Message send handler
  function handleSend() {
    threadCollapsed && setThreadCollapsed(false);
    const text = input.trim();
    if (busy) {
      stop();
      return;
    }
    if (!text && !attachment) return;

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
  }

  return (
    <motion.div
      className="grid w-135 grid-rows-[minmax(0,1fr)_auto] justify-items-center gap-3 pointer-events-auto"
      style={{ height }}
      initial={false}
      animate={
        closing
          ? { opacity: 0, y: 0, scale: 0.9, filter: "blur(8px)" }
          : { opacity: 1, y: 0, scale: 1 }
      }
      transition={{ duration: 0.2, ease: "easeIn" }}
      onPointerDownCapture={unlockAudio}
    >
      <Thread
        messages={messages}
        status={status}
        collapsed={threadCollapsed}
        onCollapsedChange={setThreadCollapsed}
        onResizeStart={() => {
          const current = height.get();
          virtual.set(current);
        }}
        onResize={(deltaY) => {
          virtual.set(virtual.get() - deltaY);
          if (virtual.get() <= MIN - 300) {
            virtual.set(MIN);
            height.set(MIN);
            setThreadCollapsed(true);
            return;
          }
          height.set(rubberBand(virtual.get()));
        }}
        onResizeEnd={() => {
          virtual.set(Math.max(MIN, Math.min(MAX, virtual.get())));
          height.set(virtual.get());
        }}
      />

      <Surface className="row-start-2 p-3" width={340}>
        <Composer
          input={input}
          setInput={setInput}
          handleSend={handleSend}
          hasMessages={hasMessages}
          status={status}
          hasSelection={hasSelection}
          attachment={attachment}
          setAttachment={setAttachment}
        />
      </Surface>
    </motion.div>
  );
}

// Constants
const MIN = 456;
const MAX = 676;
const RESISTANCE = 0.55;
const BAND = 60;

// Rubber band function
const rubberBand = (value: number) => {
  const edge = value < MIN ? MIN : value > MAX ? MAX : null;
  if (edge === null) return value;

  const distance = Math.abs(value - edge);
  const offset =
    (distance * RESISTANCE * BAND) / (BAND + distance * RESISTANCE);

  return edge + Math.sign(value - edge) * offset;
};
