import { motion } from "motion/react";
import Messages from "../chat/messages";
import type { ChatStatus } from "ai";
import type { RippleUIMessage } from "@/lib/ai/agent/types";
import Surface from "./surface";
import { cn } from "cn";
import { useState } from "react";

export default function Thread({
  messages,
  status,
  collapsed,
  onCollapsedChange,
  onResizeStart,
  onResize,
  onResizeEnd,
}: {
  messages: RippleUIMessage[];
  status: ChatStatus;
  collapsed: boolean;
  onCollapsedChange: (collapsed: boolean) => void;
  onResizeStart?: () => void;
  onResize?: (deltaY: number) => void;
  onResizeEnd?: () => void;
}) {
  const assistantMessagesCount = messages.filter(
    (m) => m.role === "assistant",
  ).length;
  if (messages.length === 0) return null;

  const [dragging, setDragging] = useState(false);

  return (
    <Surface
      animation="slide-down"
      className={cn(
        "select-none group",
        collapsed ? "self-end" : "h-full min-h-0 w-140",
      )}
    >
      {collapsed ? (
        <motion.p
          initial={{ opacity: 0, scaleY: 0.8, filter: "blur(12px)" }}
          animate={{ opacity: 1, scaleY: 1, filter: "blur(0px)" }}
          transition={{ duration: 0.4 }}
          className="p-2 px-3 text-zinc-50/60"
          onClick={() => {
            onCollapsedChange(false);
            setDragging(false);
          }}
        >
          {status === "streaming" || status === "submitted"
            ? "Working"
            : assistantMessagesCount > 1
              ? `Reveal ${assistantMessagesCount} Messages`
              : "Reveal Thread"}
        </motion.p>
      ) : (
        <>
          <Messages messages={messages} status={status} />
          <motion.div
            onPanStart={() => {
              setDragging(true);
              onResizeStart?.();
            }}
            onPan={(_, info) => {
              onResize?.(info.delta.y);
            }}
            onPanEnd={() => {
              setDragging(false);
              onResizeEnd?.();
            }}
            className="absolute inset-x-0 top-0 flex h-6 touch-none items-start justify-center pt-2"
          >
            <div
              className={cn(
                "bg-zinc-50/0 h-1.5 w-12 rounded-full transition-all duration-300",
                dragging ? "bg-zinc-50/60 w-14" : "group-hover:bg-zinc-100/20",
              )}
            />
          </motion.div>
        </>
      )}
    </Surface>
  );
}
