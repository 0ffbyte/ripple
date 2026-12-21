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
  animation?: "waterdrop" | "slide-down";
}

const HIGHLIGHT =
  "inset 0 0px 1px 1px rgba(255, 255, 255, 0.36), 0 0 0 1px rgba(0, 0, 0, 0.36)";

const MIN_COMPOSER_WIDTH = 64;
const COMPOSER_WIDTH = 340;

export default function Surface({
  children,
  className,
  animation = "waterdrop",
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
        highlight.jump(0);
        fadeIn(1); // fallback, replaced by the complete handler if it fires
      }}
      onLayoutAnimationComplete={() => {
        fadeIn(0.1);
      }}
      initial={{
        opacity: 0,
        filter: "blur(16px)",
        backgroundColor: "#27272A",
        y: animation === "waterdrop" ? 420 : -128,
        width: animation === "waterdrop" ? MIN_COMPOSER_WIDTH : undefined,
        scale: animation === "waterdrop" ? 0.4 : undefined,
        scaleY: animation === "slide-down" ? 0.2 : undefined,
      }}
      animate={{
        opacity: 1,
        filter: "blur(0px)",
        backgroundColor:
          animation === "slide-down"
            ? "linear-gradient(to bottom, #27272A80, #27272A)"
            : "#27272A80",
        y: 0,
        width: animation === "waterdrop" ? COMPOSER_WIDTH : undefined,
        scale: animation === "waterdrop" ? 1 : undefined,
        scaleY: animation === "slide-down" ? 1 : undefined,
      }}
      transition={{
        type: "spring",
        stiffness: animation === "waterdrop" ? 300 : 220,
        damping: animation === "waterdrop" ? 12 : 24,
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
        backgroundColor: {
          duration: 0.4,
          ease: "linear",
          delay: 0.2,
        },
      }}
      style={{
        backdropFilter: "blur(20px)",
        boxShadow: "0 24px 32px rgba(0, 0, 0, 0.4)",
      }}
      className={cn("relative rounded-[36px]")}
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

      {/* content */}
      <motion.div
        className={cn(
          "h-full w-full overflow-clip rounded-[36px] text-zinc-50/90",
          className,
        )}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.2 }}
      >
        {children}
      </motion.div>
    </motion.div>
  );
}
