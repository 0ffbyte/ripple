"use client";
import { cn } from "cn";
import { motion } from "motion/react";

export default function Home() {
  return (
    <div className="flex flex-col flex-1 items-center justify-center bg-zinc-50 font-sans">
      <RipplingText text="Rippling" />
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
            y: [0, -2, 0, 2, 0],
            rotate: [0, -12, 0, 6, 0],
            opacity: [1, 0.4, 1],
            filter: ["blur(0px)", "blur(1px)", "blur(0px)"],
            transition: {
              duration: 0.4,
              delay: index * 0.028,
              ease: "linear",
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
