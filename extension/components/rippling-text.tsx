import { cn } from "cn";
import { motion } from "motion/react";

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
            y: [0, -2, 0, 2, 0, 0, 0],
            rotate: [0, -12, 0, 6, 0, 0, 0],
            opacity: [1, 0.4, 1],
            filter: ["blur(0px)", "blur(1px)", "blur(0px)"],
            transition: {
              duration: 0.4,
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

export default RipplingText;
