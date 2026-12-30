import { useState, useEffect, useRef, useMemo } from "react";
import { motion, useMotionValue } from "motion/react";
import Markdown from "../markdown";
import {
  isReasoningUIPart,
  isToolUIPart,
  type ChatStatus,
  type ReasoningUIPart,
  type ToolUIPart,
  type UIMessage,
} from "ai";
import { cn } from "cn";
import type { Tools } from "@/lib/ai/agent/tools";
import { playTraceCue } from "@/lib/audio";
import { getThoughtLabel } from "@/lib/verbs";
import type { Complexity, TaskName } from "@/lib/ai/agent/router";
import { pickVerb } from "@/lib/verbs";
import RipplingText from "./rippling-text";

const getTraceLabel = (isActive: boolean, seconds: number) => {
  if (isActive) return <RipplingText text="Rippling" />;

  return (
    <span className="text-zinc-50/60">
      {seconds >= 8
        ? `Worked for ${seconds}s`
        : seconds === 0
          ? "Done"
          : "Worked briefly"}
    </span>
  );
};

const COMPLEXITY_METER = {
  low: "bg-[#00E5BF]",
  medium: "bg-[#E5E500]",
  high: "bg-[#E50060]",
} as const satisfies Record<Complexity, string>;

const COMPLEXITY_LEVELS = Object.keys(COMPLEXITY_METER) as Complexity[];

function TraceLoader({ complexity = "medium" }: { complexity?: Complexity }) {
  const rippleVerb = useMemo(() => pickVerb(complexity), [complexity]);
  const active = Object.keys(COMPLEXITY_METER).indexOf(complexity);
  const color = COMPLEXITY_METER[complexity];

  return (
    <div key="trace-loader" className="flex items-center gap-2 p-3 pb-0">
      <RipplingText text={rippleVerb ?? ""} />
      <div
        className="flex items-center gap-0.5"
        aria-label={`${complexity} complexity`}
      >
        {COMPLEXITY_LEVELS.map((level, i) => {
          const isActive = i <= active;
          return (
            <motion.div
              key={level}
              initial={{
                opacity: 0,
                filter: "blur(4px)",
                x: 0,
                height: 8,
                y: 8,
              }}
              animate={{
                opacity: isActive ? [0, 4, 0.6, 0.9, 1, 0.5, 0.7, 0.3, 1] : 1,
                filter: "blur(0px)",
                x: 0,
                height: 16,
                y: 0,
              }}
              transition={{
                duration: 0.2,
                delay: i * 0.08 + 0.24,
                ...(isActive && {
                  opacity: {
                    duration: 0.6,
                    repeat: Infinity,
                    delay: i * 0.08 + 0.24,
                  },
                }),
              }}
              className={cn(
                "w-2 rounded-full",
                isActive ? color : "bg-zinc-100/20",
              )}
            />
          );
        })}
      </div>
    </div>
  );
}

export default function Trace({
  parts,
  hasResponse,
  status,
  task,
  complexity,
}: {
  parts: UIMessage["parts"];
  hasResponse: boolean;
  status: ChatStatus;
  task?: TaskName;
  complexity?: Complexity;
}) {
  const traceParts = parts.filter(
    (p) => isReasoningUIPart(p) || isToolUIPart(p),
  );
  const isActive =
    traceParts.some((part) => "state" in part && part.state === "streaming") ||
    (!hasResponse && status !== "ready");

  const [open, setOpen] = useState(isActive);

  const elapsed = useRef(0);
  const wasActive = useRef<boolean | null>(null);
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    if (wasActive.current === null) {
      wasActive.current = isActive;
      if (isActive) playTraceCue("begin");
      return;
    }

    if (wasActive.current !== isActive) {
      playTraceCue(isActive ? "begin" : "done");
      wasActive.current = isActive;
    }
  }, [isActive]);

  useEffect(() => {
    if (!isActive) {
      setOpen(false);
      setSeconds(Math.floor(elapsed.current / 1000));
      return;
    }

    const resumedAt = Date.now() - elapsed.current;
    const sync = () => {
      elapsed.current = Date.now() - resumedAt;
    };

    const id = window.setInterval(() => {
      sync();
      setSeconds(Math.floor(elapsed.current / 1000));
    }, 1000);

    return () => {
      window.clearInterval(id);
      sync();
    };
  }, [isActive]);

  if (status === "submitted") return <TraceLoader complexity={complexity} />;
  if (!isActive && traceParts.length === 0) return null;

  return (
    <motion.div
      initial={{ opacity: 0, filter: "blur(4px)", y: 12 }}
      animate={{ opacity: 1, filter: "blur(0px)", y: 0 }}
      transition={{ duration: 0.2 }}
      className="w-full items-start flex flex-col gap-2 max-w-xl p-3 pb-0"
    >
      <motion.button
        name="trace-label"
        type="button"
        onClick={() => traceParts.length > 0 && setOpen((o) => !o)}
        disabled={traceParts.length === 0}
        aria-expanded={open}
      >
        {getTraceLabel(isActive, seconds)}
      </motion.button>

      {/* trace parts */}
      {open && (
        <motion.ol className="flex flex-col gap-2">
          {traceParts.map((part, idx) => {
            return (
              <motion.div
                key={idx}
                initial={{ opacity: 0, filter: "blur(4px)", y: 12 }}
                animate={{ opacity: 1, filter: "blur(0px)", y: 0 }}
                transition={{ duration: 0.2, delay: idx * 0.04 }}
              >
                {part.type === "reasoning" ? (
                  <ReasoningStep part={part} task={task} />
                ) : (
                  <ToolStep part={part as ToolUIPart} />
                )}
              </motion.div>
            );
          })}
        </motion.ol>
      )}
    </motion.div>
  );
}

const ReasoningStep = ({
  part,
  task,
}: {
  part: ReasoningUIPart;
  task?: TaskName;
}) => {
  const isActive = part.state === "streaming";
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isActive && ref.current) {
      ref.current.scrollTo({
        top: ref.current.scrollHeight,
        behavior: "smooth",
      });
    }
  }, [part.text, isActive]);

  const label = useMemo(() => getThoughtLabel(task ?? "chat"), [task]);
  if (!isActive && label == null) return null;

  return (
    <li className="text-zinc-50/60 whitespace-pre-wrap leading-relaxed">
      {isActive ? (
        <div
          ref={ref}
          className="max-h-60 overflow-hidden mask-[linear-gradient(to_bottom,transparent,black_10%)]"
        >
          <Markdown value={part.text} streaming={isActive} />
        </div>
      ) : (
        <p>{label}</p>
      )}
    </li>
  );
};

type ToolStatus = "pending" | "running" | "done" | "error";

const formatToolName = (name: string) => name.replace(/[-_]/g, " ");

const ToolStep = ({ part }: { part: ToolUIPart }) => {
  const name = part.type.startsWith("tool-") ? part.type.slice(5) : part.type;

  const status: ToolStatus =
    part.state === "output-available"
      ? "done"
      : part.state === "output-error"
        ? "error"
        : part.state === "input-available"
          ? "running" // args complete, tool executing
          : "pending"; // input-streaming, args still arriving

  const isLive = status === "pending" || status === "running";

  switch (name) {
    case "search_web": {
      const query = (
        part.input as Partial<Tools["search_web"]["input"]> | undefined
      )?.question;

      const verb =
        status === "done"
          ? "Searched"
          : status === "error"
            ? "Failed searching"
            : "Searching";

      return (
        <p className={cn("text-zinc-50/60", isLive && "animate-pulse")}>
          {verb} the web
          {query && (
            <>
              {" "}
              for <span className="text-zinc-50/90">{query}</span>
            </>
          )}
        </p>
      );
    }

    case "view_tab": {
      const verb =
        status === "done"
          ? "Viewed"
          : status === "error"
            ? "Failed viewing"
            : "Viewing";

      return (
        <p className={cn("text-zinc-50/60", isLive && "animate-pulse")}>
          {verb} the tab
        </p>
      );
    }

    case "list_tabs": {
      const count = (part.output as Tools["list_tabs"]["output"] | undefined)
        ?.tabs?.length;

      const icons = (
        part.output as Tools["list_tabs"]["output"] | undefined
      )?.tabs.map((t) => (t as { icon?: string }).icon);

      const verb =
        status === "done"
          ? "Listed"
          : status === "error"
            ? "Failed listing"
            : "Listing";

      return (
        <p
          className={cn(
            "text-zinc-50/60 flex gap-2",
            isLive && "animate-pulse",
          )}
        >
          {verb}{" "}
          {count != null ? (
            <span className="text-zinc-50/90 flex">
              {count} tabs{" "}
              <div className="flex items-center pl-3">
                {icons?.map((icon) => (
                  <img
                    src={icon}
                    alt="Tab icon"
                    className="w-5 h-5 rounded-full -ml-1 object-contain bg-zinc-50/10 border border-zinc-50/10"
                  />
                ))}
              </div>
            </span>
          ) : (
            "open tabs"
          )}
        </p>
      );
    }

    case "read_memory": {
      const query = (
        part.input as Partial<Tools["read_memory"]["input"]> | undefined
      )?.query;
      const output = part.output as
        | Partial<Tools["read_memory"]["output"]>
        | undefined;
      const count = output?.history ? output.history.length : undefined;

      const verb =
        status === "done"
          ? "Recalled"
          : status === "error"
            ? "Failed recalling"
            : "Recalling";

      return (
        <p className={cn("text-zinc-50/60", isLive && "animate-pulse")}>
          {verb}{" "}
          {count != null ? (
            <span className="text-zinc-50/90">{count} memories</span>
          ) : (
            "memory"
          )}
          {query && (
            <>
              {" "}
              for <span className="text-zinc-50/90">{query}</span>
            </>
          )}
        </p>
      );
    }

    case "read_tab": {
      const tabTitle = (
        part.output as Partial<Tools["read_tab"]["output"]> | undefined
      )?.title;

      const verb =
        status === "done"
          ? "Read"
          : status === "error"
            ? "Failed reading"
            : "Reading";

      return (
        <p className={cn("text-zinc-50/60", isLive && "animate-pulse")}>
          {verb}{" "}
          {tabTitle ? (
            <span className="text-zinc-50/90">{tabTitle}</span>
          ) : (
            "a tab"
          )}
        </p>
      );
    }

    case "open_tab": {
      const url = (
        part.input as Partial<Tools["open_tab"]["input"]> | undefined
      )?.url;
      const title = (
        part.output as Partial<Tools["open_tab"]["output"]> | undefined
      )?.title;

      const verb =
        status === "done"
          ? "Opened"
          : status === "error"
            ? "Failed opening"
            : "Opening";

      return (
        <p className={cn("text-zinc-50/60", isLive && "animate-pulse")}>
          {verb}{" "}
          {title ? (
            <span className="text-zinc-50/90">{title}</span>
          ) : url ? (
            <span className="text-zinc-50/90">{url}</span>
          ) : (
            "a tab"
          )}
        </p>
      );
    }

    case "play_game": {
      const verb =
        status === "done"
          ? "Hit"
          : status === "error"
            ? "Failed hitting"
            : "Hitting";

      return (
        <p className={cn("text-zinc-50/60", isLive && "animate-pulse")}>
          {verb} the Arcade
        </p>
      );
    }

    case "play_midi": {
      const verb =
        status === "done"
          ? "Played"
          : status === "error"
            ? "Failed playing"
            : "Playing";

      return (
        <p className={cn("text-zinc-50/60", isLive && "animate-pulse")}>
          {verb} a tune
        </p>
      );
    }

    default: {
      const label = formatToolName(name);
      return (
        <p className={cn("text-zinc-50/60", isLive && "animate-pulse")}>
          {isLive
            ? "Calling"
            : status === "error"
              ? "Failed calling"
              : "Called"}{" "}
          <span className="text-zinc-50/90">{label}</span>
        </p>
      );
    }
  }
};
