import { useState } from "react";
import { motion, type HTMLMotionProps } from "motion/react";
import { cn } from "cn";

interface SurfaceProps extends HTMLMotionProps<"div"> {
  children?: React.ReactNode;
  className?: string;
  width?: number;
  isStatic?: boolean;
}

const HIGHLIGHT =
  "inset 0 0 1px 1px rgba(255, 255, 255, 0.38), 0 0 0 1px rgba(0, 0, 0, 0.48)";

export default function Surface({
  children,
  className,
  width,
  isStatic = true,
  ...props
}: SurfaceProps) {
  const [isLayoutAnimating, setIsLayoutAnimating] = useState(false);

  return (
    <motion.div
      layout
      whileTap={{ scale: 0.99 }}
      onLayoutAnimationStart={() => {
        if (!isStatic) setIsLayoutAnimating(true);
      }}
      onLayoutAnimationComplete={() => {
        if (!isStatic) setIsLayoutAnimating(false);
      }}
      initial={{
        opacity: 0,
        filter: "blur(24px)",
        y: 256,
        width: width ? 0 : undefined,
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
        stiffness: 240,
        damping: 16,
        filter: {
          duration: 0.6,
        },
        width: {
          type: "spring",
          stiffness: 300,
          damping: 16,
        },
      }}
      style={{
        borderRadius: "36px",
        backdropFilter: "blur(24px)",
        boxShadow: "0 24px 32px rgba(0, 0, 0, 0.4)",
      }}
      className={cn("bg-zinc-800/55 relative", className)}
      {...props}
    >
      <motion.div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{ borderRadius: "36px", boxShadow: HIGHLIGHT }}
        initial={false}
        animate={{ opacity: isLayoutAnimating ? 0 : 1 }}
        transition={
          isLayoutAnimating
            ? { duration: 0.01, ease: "easeOut" }
            : { duration: 0.4, ease: "easeInOut", delay: 0.1 }
        }
      />
      {children}
    </motion.div>
  );
}
