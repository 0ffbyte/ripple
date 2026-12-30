import { useEffect, useState } from "react";
import { cn } from "cn";
import { AnimatePresence, motion } from "motion/react";
import Surface from "./surface";

const PHRASES = [
  "Getting Ripple ready",
  "This is a one-time setup",
  "Browser must stay open",
];

const PHRASE_MS = 4000;

export default function SetupScreen({
  progress,
  className,
}: {
  progress: number;
  className?: string;
}) {
  const [phraseIndex, setPhraseIndex] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      setPhraseIndex((current) => (current + 1) % PHRASES.length);
    }, PHRASE_MS);
    return () => window.clearInterval(id);
  }, []);

  return (
    <Surface
      animation="slide-down"
      className={cn(
        "p-8 w-100 flex flex-col gap-2 font-medium row-start-2",
        className,
      )}
    >
      <div className="flex flex-col gap-1">
        <div className="w-full flex justify-between">
          <div className="relative overflow-hidden">
            <AnimatePresence mode="wait" initial={false}>
              <motion.p
                key={PHRASES[phraseIndex]}
                className="text-lg font-medium"
                initial={{ opacity: 0, y: 6, filter: "blur(4px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, y: -6, filter: "blur(4px)" }}
                transition={{ duration: 0.35, ease: "easeOut" }}
              >
                {PHRASES[phraseIndex]}
              </motion.p>
            </AnimatePresence>
          </div>
          <p className="text-4xl">{progress}%</p>
        </div>
      </div>

      <div className="flex w-full items-center justify-between gap-0.5">
        {Array.from({ length: 24 }, (_, i) => {
          const isActive = i < Math.round((progress / 100) * 24);
          return (
            <motion.div
              key={i}
              animate={{
                opacity: isActive ? [0.4, 0.4, 1] : 1,
              }}
              transition={{
                duration: isActive ? 0.24 : 0,
                delay: i * 0.04,
                repeat: Infinity,
                repeatType: "loop",
              }}
              className={cn(
                "w-full h-6 rounded-full transition-all duration-700",
                isActive ? "bg-[#00E5BF]" : "bg-zinc-100/20 h-2 translate-y-2",
              )}
            />
          );
        })}
      </div>
    </Surface>
  );
}
