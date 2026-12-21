import { memo, useEffect, useMemo, useRef } from "react";
import { motion, useSpring } from "motion/react";
import { cn } from "cn";
import Markdown from "./markdown";
import { groupByTurn } from "@/lib/ui";
import { isFileUIPart, isTextUIPart, isToolUIPart, type ChatStatus } from "ai";
import Trace from "./trace";
import ToolWidget from "./tool-widget";
import type { RippleUIMessage } from "@/lib/ai/agent/types";
import { TextCursorInputIcon } from "lucide-react";
import { animate } from "motion";
import { playTraceCue } from "@/lib/audio";
import type { TaskName } from "@/lib/ai/agent/router";

function Messages({
  messages,
  status,
}: {
  messages: RippleUIMessage[];
  status: ChatStatus;
}) {
  const turns = useMemo(() => groupByTurn(messages), [messages]);
  const lastTurnRef = useRef<HTMLDivElement>(null);
  const isInitialMount = useRef(true);

  // smooth scroll logic
  useEffect(() => {
    if (isInitialMount.current) {
      lastTurnRef.current?.scrollIntoView({
        block: "start",
        behavior: "auto",
      });
      isInitialMount.current = false;
    }

    if (turns.length < 2) return;
    else {
      lastTurnRef.current?.scrollIntoView({
        block: "start",
        behavior: "smooth",
      });
    }
  }, [turns.length]);

  if (messages.length === 0) return null;

  return (
    <motion.div
      layout="position"
      className="h-full overflow-clip overflow-y-auto overflow-x-hidden scrollbar-none [&::-webkit-scrollbar]:hidden flex flex-col gap-4 border-0 border-red-500"
      style={{
        borderRadius: "36px",
      }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.6 }}
    >
      {turns.map((turn, idx) => {
        const isLastTurn = idx === turns.length - 1;

        return (
          <div
            key={idx}
            ref={isLastTurn ? lastTurnRef : undefined}
            className={cn(
              "flex flex-col gap-4 p-4 shrink-0",
              isLastTurn && "min-h-full",
            )}
          >
            {turn.messages.map((m) => {
              if (m.role === "user")
                return <UserMessage key={m.id} message={m} />;

              if (m.role === "assistant")
                return (
                  <AssistantMessage key={m.id} message={m} status={status} />
                );
            })}
          </div>
        );
      })}
    </motion.div>
  );
}

function AssistantMessage({
  message,
  status,
}: {
  message: RippleUIMessage;
  status: ChatStatus;
}) {
  const hasResponse = message.parts.some(
    (part) => isTextUIPart(part) && part.text.length > 0,
  );
  const task = message.metadata?.task ?? ("chat" as TaskName);
  const complexity = message.metadata?.complexity ?? "low";

  const scale = useSpring(1, {
    stiffness: 240,
    damping: 24,
  });

  const handleClick = () => {
    if (status !== "ready") return;
    navigator.clipboard.writeText(
      message.parts
        .map((part) => {
          if (isTextUIPart(part)) {
            return part.text;
          }
          return "";
        })
        .join("\n"),
    );
    playTraceCue("begin");
  };

  return (
    <motion.article
      key={message.id}
      className="w-full flex flex-col"
      initial={{ opacity: 0, filter: "blur(4px)", y: 12 }}
      animate={{ opacity: 1, filter: "blur(0px)", y: 0 }}
      transition={{ duration: 0.2 }}
    >
      <Trace
        parts={message.parts}
        hasResponse={hasResponse}
        task={task}
        complexity={complexity}
        status={status}
      />

      <motion.div
        onClick={handleClick}
        onMouseDown={() => {
          animate(scale, [1, 0.92, 1], { duration: 0.2, ease: "easeInOut" });
        }}
        style={{
          scale,
        }}
        className={cn(
          "p-3 rounded-2xl",
          status === "ready" &&
            "active:bg-zinc-50/12 active:cursor-copy hover:border-zinc-50/0 transition-colors delay-100 duration-200",
        )}
      >
        {message.parts.map((part, idx) => {
          if (isTextUIPart(part)) {
            return (
              <Markdown
                key={idx}
                id={message.id}
                value={part.text}
                streaming={part.state === "streaming"}
                caret
              />
            );
          }

          if (isToolUIPart(part) && hasResponse) {
            return <ToolWidget key={part.toolCallId} part={part} />;
          }
        })}
      </motion.div>
    </motion.article>
  );
}

function UserMessage({ message }: { message: RippleUIMessage }) {
  return (
    <motion.article
      initial={{ opacity: 0, filter: "blur(4px)", y: 12 }}
      animate={{ opacity: 1, filter: "blur(0px)", y: 0 }}
      transition={{ duration: 0.2, delay: 0.24 }}
      key={message.id}
      className="flex flex-col gap-2 w-fit items-end self-end max-w-[80%]"
    >
      {message.parts.map((part, idx) => {
        if (isTextUIPart(part))
          return (
            <div key={idx} className="w-fit p-3 py-2 bg-zinc-50/12 rounded-3xl">
              <p className="ellipsis line-clamp-3">{part.text}</p>
            </div>
          );
        if (part.type === "data-selection")
          return (
            <div
              key={idx}
              className="w-fit p-3 py-2 gap-2 flex text-zinc-50/60"
            >
              <span>With Selection </span> <TextCursorInputIcon size={20} />
            </div>
          );
        if (isFileUIPart(part) && part.mediaType.startsWith("image"))
          return (
            <img
              key={idx}
              src={part.url}
              alt={part.filename ?? "Attached image"}
              className="max-h-28 rounded-3xl object-cover"
            />
          );
      })}
    </motion.article>
  );
}

export default memo(Messages);
