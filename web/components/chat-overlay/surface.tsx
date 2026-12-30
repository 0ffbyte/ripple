import { useEffect } from "react";
import {
  animate,
  motion,
  useMotionValue,
  type HTMLMotionProps,
} from "motion/react";
import { cn } from "cn";

const VARIANTS = {
  waterdrop: {
    from: { y: 420, width: 64, scale: 0.4 },
    to: { y: 0, width: 340, scale: 1 },
    physics: { stiffness: 300, damping: 12 },
  },
  "slide-down": {
    from: { y: -128, scaleY: 0.2 },
    to: { y: 0, scaleY: 1 },
    physics: { stiffness: 220, damping: 24 },
  },
};

const BLURRED = { filter: "blur(16px)" };
const SHARP = { filter: "blur(0px)", transitionEnd: { filter: "none" } };
const HIDDEN = { opacity: 0, ...BLURRED };
const VISIBLE = { opacity: 1, ...SHARP };

// cq units only see ancestors, so the outer div is what the shape measures
function Squircle({
  layer,
  className,
  ...props
}: HTMLMotionProps<"div"> & { layer?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        "pointer-events-none absolute inset-0 @container-size",
        layer,
      )}
    >
      <motion.div
        className={cn("size-full squircle-[48px]", className)}
        {...props}
      />
    </div>
  );
}

export default function Surface({
  children,
  className,
  animation = "waterdrop",
  ...props
}: HTMLMotionProps<"div"> & { animation?: keyof typeof VARIANTS }) {
  const { from, to, physics } = VARIANTS[animation];
  const spring = { type: "spring", mass: 1.2, ...physics } as const;
  const enter = { ...spring, filter: { duration: 0.4 } };
  const highlight = useMotionValue(0);

  // animate() cancels whatever is already running on the value
  const fadeIn = (delay: number) =>
    animate(highlight, 1, { duration: 0.4, ease: "easeInOut", delay });

  useEffect(() => {
    fadeIn(0.1);
  }, []);

  return (
    <motion.div
      layout
      whileTap={{ scale: 0.98 }}
      onLayoutAnimationStart={() => {
        highlight.jump(0);
        fadeIn(1); // fallback in case the complete handler never fires
      }}
      onLayoutAnimationComplete={() => fadeIn(0.1)}
      initial={from}
      animate={to}
      transition={{
        ...spring,
        width: { type: "spring", stiffness: 300, damping: 16, delay: 0.36 },
      }}
      className={cn("relative isolate")}
      {...props}
    >
      {/* background */}
      <Squircle
        layer="-z-10"
        initial={{
          ...HIDDEN,
          backgroundImage: "linear-gradient(#27272A, #27272A)",
        }}
        animate={{
          ...VISIBLE,
          backgroundImage: "linear-gradient(#27272A80, #27272A66)",
        }}
        transition={{
          ...enter,
          backgroundImage: { duration: 0.4, ease: "linear", delay: 0.2 },
        }}
        style={{
          backdropFilter: "blur(14px)",
          boxShadow: "0 24px 32px rgba(0, 0, 0, 0.32)",
        }}
      />

      <motion.div
        className={cn(
          "relative flex h-full min-h-0 w-full squircle-[48px] flex-col gap-[inherit] overflow-clip",
          className,
        )}
        initial={HIDDEN}
        animate={VISIBLE}
        transition={enter}
      >
        {children}
      </motion.div>

      {/* highlight */}
      <Squircle
        layer="z-5"
        initial={BLURRED}
        animate={SHARP}
        transition={{ duration: 0.4 }}
        style={{
          boxShadow:
            "inset 0 0 1px 1px rgba(255,255,255,0.36), 0 0 0 1px rgba(0,0,0,0.28)",
          opacity: highlight,
        }}
      />
    </motion.div>
  );
}
