"use client";
import RippleSkip from "@/components/ripple-skip";
import { cn } from "cn";
import { motion } from "motion/react";
import { Fragment } from "react";

export default function Home() {
  return (
    <div className="flex flex-col bg-zinc-600 h-screen flex-1 items-center justify-center font-sans">
      <div className="w-160">
        <RippleSkip />
      </div>
    </div>
  );
}

const RipplingText = ({
  text,
  className,
  cycle = 1,
}: {
  text: string;
  className?: string;
  cycle?: number;
}) => {
  const words = text.split(" ");

  // Keep the total wave length reasonable for long strings
  const stagger = Math.min(0.04, 0.8 / Math.max(text.length, 1));

  let index = 0;

  return (
    <p className={cn(className)} aria-label={text}>
      {words.map((word, w) => (
        <Fragment key={w}>
          {/* nowrap per word so lines only break between words */}
          <span aria-hidden className="inline-block whitespace-nowrap">
            {word.split("").map((char) => {
              const i = index++;
              return (
                <motion.span
                  key={i}
                  className="inline-block will-change-transform"
                  initial={false}
                  animate={{
                    y: [0, -4, 0, 0],
                    rotate: [0, -8, 0, 0],
                    opacity: [1, 0.5, 1, 1],
                    filter: [
                      "blur(0px)",
                      "blur(1px)",
                      "blur(0px)",
                      "blur(0px)",
                    ],
                  }}
                  transition={{
                    duration: cycle,
                    times: [0, 0.12, 0.28, 1], // motion in the first ~28%, rest after
                    ease: "easeInOut",
                    repeat: Infinity,
                    delay: i * stagger,
                  }}
                >
                  {char}
                </motion.span>
              );
            })}
          </span>
          {w < words.length - 1 && " "}
        </Fragment>
      ))}
    </p>
  );
};
