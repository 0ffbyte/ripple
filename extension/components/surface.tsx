import { useRef } from "react";
import {
  animate,
  motion,
  useMotionValue,
  type HTMLMotionProps,
} from "motion/react";
import { cn } from "cn";

interface SurfaceProps extends HTMLMotionProps<"div"> {
  children?: React.ReactNode;
  className?: string;
  width?: number;
  isStatic?: boolean;
}

const HIGHLIGHT =
  "inset 0 0 1px 1px rgba(255, 255, 255, 0.36), 0 0 0 1px rgba(0, 0, 0, 0.36)";

export default function Surface({
  children,
  className,
  width,
  isStatic = true,
  ...props
}: SurfaceProps) {
  const highlight = useMotionValue(1);
  const fade = useRef<ReturnType<typeof animate> | null>(null);

  const fadeIn = (delay: number) => {
    fade.current?.stop();
    fade.current = animate(highlight, 1, {
      duration: 0.4,
      ease: "easeInOut",
      delay,
    });
  };

  return (
    <motion.div
      layout
      whileTap={{ scale: 0.98 }}
      onLayoutAnimationStart={() => {
        if (isStatic) return;
        highlight.jump(0);
        fadeIn(1); // fallback, replaced by the complete handler if it fires
      }}
      onLayoutAnimationComplete={() => {
        if (!isStatic) fadeIn(0.1);
      }}
      initial={{
        opacity: 0,
        filter: "blur(16px)",
        y: 360,
        width: width ? 92 : undefined,
        scale: 0.4,
      }}
      animate={{
        opacity: 1,
        filter: "blur(0px)",
        y: 0,
        width: width ? width : undefined,
        scale: 1,
      }}
      transition={{
        type: "spring",
        stiffness: 300,
        damping: 14,
        mass: 1.2,

        filter: {
          duration: 0.4,
        },
        width: {
          type: "spring",
          stiffness: 300,
          damping: 16,
          delay: 0.36,
        },
      }}
      style={{
        backdropFilter: "blur(20px)",
        boxShadow: "0 24px 32px rgba(0, 0, 0, 0.4)",
      }}
      className={cn("bg-zinc-800/50 relative rounded-[36px]", className)}
      {...props}
    >
      {/* highlight */}
      <motion.div
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-[36px]"
        style={{
          boxShadow: HIGHLIGHT,
          opacity: highlight,
        }}
      />
      {children}
    </motion.div>
  );
}
