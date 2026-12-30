import { useContext, useRef, type ReactNode } from "react";
import { StreamdownContext } from "streamdown";
import { useSpring, motion, animate } from "motion/react";

export default function DraftBlock({
  title,
  children,
}: {
  title?: unknown;
  children?: ReactNode;
}) {
  const { isAnimating } = useContext(StreamdownContext);
  const heading = typeof title === "string" ? title.trim() : "";
  const bodyRef = useRef<HTMLDivElement>(null);

  const scale = useSpring(1, {
    stiffness: 240,
    damping: 18,
  });

  const handleCopy = () => {
    if (isAnimating) return;
    const body = bodyRef.current?.innerText.trim() ?? "";
    void navigator.clipboard.writeText(
      heading ? `${heading}\n\n${body}` : body,
    );
  };

  if (isAnimating) return <p>Drafting...</p>;

  return (
    <motion.div
      className="squircle-[28px] p-4 max-h-64 overflow-hidden flex flex-col gap-5 bg-zinc-800/28 overflow-y-auto active:bg-zinc-50/12 active:cursor-copy transition-colors delay-100 duration-200"
      onClick={handleCopy}
      onMouseDown={() => {
        animate(scale, [1, 0.92, 1], { duration: 0.2, ease: "easeInOut" });
      }}
      style={{
        scale,
      }}
    >
      <div className="w-full flex items-center justify-between">
        <button>Copy</button>
        <button>Edit</button>
      </div>
      <div className="flex flex-col gap-2">
        {heading ? (
          <div className="text-xl font-semibold mb-2">{heading}</div>
        ) : null}
        <div ref={bodyRef} className="text-ellipsis">
          {children}
        </div>
      </div>
    </motion.div>
  );
}
