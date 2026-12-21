import { motion, useMotionValue, useSpring } from "motion/react";
import { useEffect, useState } from "react";
import { unlockAudio } from "@/lib/audio";
import Thread from "./thread";
import Surface from "./surface";
import Composer from "../chat/composer";
import { playTraceCue } from "@/lib/audio";
import SetupScreen from "./setup-screen";
import { useRippleChat } from "../chat/use-ripple-chat";

export default function ChatOverlayShell({
  selection,
  closing = false,
  onClosed,
}: {
  selection: string;
  closing?: boolean;
  onClosed?: () => void;
}) {
  const [threadCollapsed, setThreadCollapsed] = useState(false);
  const {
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
  } = useRippleChat({
    selection,
    onFinish: () => threadCollapsed && playTraceCue("done"),
  });

  const virtual = useMotionValue(MIN);
  const height = useSpring(MIN, { stiffness: 600, damping: 30 });

  useEffect(() => {
    const collapseThread = () => setThreadCollapsed(true);
    window.addEventListener("scroll", collapseThread, { passive: true });
    return () => window.removeEventListener("scroll", collapseThread);
  }, []);

  useEffect(() => {
    if (!closing || !onClosed) return;
    const id = setTimeout(onClosed, 200);
    return () => clearTimeout(id);
  }, [closing, onClosed]);

  function send() {
    if (handleSend() && threadCollapsed) setThreadCollapsed(false);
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

      {phase !== "loading" ? (
        <Surface className="row-start-2" animation="waterdrop" gradient>
          <Composer
            input={input}
            setInput={setInput}
            handleSend={send}
            hasMessages={hasMessages}
            status={status}
            hasSelection={hasSelection}
            attachment={attachment}
            setAttachment={setAttachment}
          />
        </Surface>
      ) : (
        <SetupScreen progress={progress} />
      )}
    </motion.div>
  );
}

const MIN = 456;
const MAX = 676;
const RESISTANCE = 0.55;
const BAND = 60;

const rubberBand = (value: number) => {
  const edge = value < MIN ? MIN : value > MAX ? MAX : null;
  if (edge === null) return value;

  const distance = Math.abs(value - edge);
  const offset =
    (distance * RESISTANCE * BAND) / (BAND + distance * RESISTANCE);

  return edge + Math.sign(value - edge) * offset;
};
