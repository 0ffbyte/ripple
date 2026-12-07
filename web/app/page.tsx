"use client";
import RippleSkip from "@/components/ripple-skip";
import { cn } from "cn";
import { motion } from "motion/react";

export default function Home() {
  return (
    <div className="flex flex-col flex-1 items-center justify-center bg-zinc-50 font-sans">
      <div className="w-140 h-fit">
        <RippleSkip />
      </div>
    </div>
  );
}

const RipplingText = ({
  text,
  className,
}: {
  text: string;
  className?: string;
}) => {
  const chars = text.split("");
  return (
    <p className={cn("", className)}>
      {chars.map((char, index) => (
        <motion.span
          key={index}
          className="inline-block"
          initial={{
            y: 0,
            rotate: 0,
            opacity: 0,
          }}
          animate={{
            y: [0, -2, 0, 1, 0],
            rotate: [0, -12, 0, 6, 0],
            opacity: [1, 0.4, 1],
            filter: ["blur(0px)", "blur(2px)", "blur(0px)"],
            transition: {
              duration: 0.28,
              delay: index * 0.028,
              ease: "easeInOut",
              repeat: Infinity,
              repeatType: "loop",
            },
          }}
        >
          {char === " " ? "\u00A0" : char}
        </motion.span>
      ))}
    </p>
  );
};
