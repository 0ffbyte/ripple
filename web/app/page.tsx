"use client";
import Surface from "@/components/chat-overlay/surface";
import { AnimatePresence, motion } from "motion/react";
import { cn } from "cn";
import { useEffect, useState } from "react";

const PHRASES = [
  "Getting Ripple ready",
  "This is a one-time setup",
  "Browser must stay open",
];

const PHRASE_MS = 2800;

export default function Home() {
  return (
    <div className="flex flex-col bg-zinc-50 h-screen flex-1 items-center justify-center font-sans">
      <SetupScreen progress={72} />
    </div>
  );
}

const SetupScreen = ({ progress }: { progress: number }) => {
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
      className="p-6 w-100 flex flex-col gap-2 font-medium"
    >
      <div className="flex flex-col gap-1">
        <div className="w-full flex justify-between">
          <div className="relative overflow-hidden">
            <AnimatePresence mode="wait" initial={false}>
              <motion.p
                key={PHRASES[phraseIndex]}
                initial={{ opacity: 0, y: 6, filter: "blur(4px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, y: -6, filter: "blur(4px)" }}
                transition={{ duration: 0.35, ease: "easeOut" }}
              >
                {PHRASES[phraseIndex]}
              </motion.p>
            </AnimatePresence>
          </div>
          <p className="text-2xl font-medium">{progress}%</p>
        </div>
      </div>

      <div className="flex w-full items-center justify-between">
        {Array.from({ length: 32 }, (_, i) => {
          const isActive = i < Math.round((progress / 100) * 32);
          return (
            <motion.div
              key={i}
              animate={{
                opacity: isActive ? [0.4, 0.4, 1] : 1,
              }}
              transition={{
                duration: isActive ? 0.24 : 0,
                delay: i * 0.05,
                repeat: Infinity,
                repeatType: "loop",
              }}
              className={cn(
                "w-1.5 h-3.5 rounded-full transition-all duration-200",
                isActive ? "bg-[#00E5BF]" : "bg-zinc-50/20 h-1.5",
              )}
            />
          );
        })}
      </div>
    </Surface>
  );
};
