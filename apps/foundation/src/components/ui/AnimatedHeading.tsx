import { motion, useInView, type Variants } from "framer-motion";
import { useRef } from "react";
import { cn } from "../../lib/utils";

interface AnimatedHeadingProps {
  text: string;
  className?: string;
  gradientWordIndex?: number; // Word index to apply gradient to
  gradientClass?: string;
  delay?: number;
}

export function AnimatedHeading({
  text,
  className,
  gradientWordIndex = -1,
  gradientClass = "gradient-text",
  delay = 0,
}: AnimatedHeadingProps) {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: "-10% 0px" });

  const words = text.split(" ");

  const container: Variants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { staggerChildren: 0.1, delayChildren: delay * 0.1 },
    },
  };

  const child: Variants = {
    visible: {
      opacity: 1,
      y: 0,
      rotateZ: 0,
      transition: {
        type: "spring",
        damping: 12,
        stiffness: 100,
      },
    },
    hidden: {
      opacity: 0,
      y: 40,
      rotateZ: 2,
      transition: {
        type: "spring",
        damping: 12,
        stiffness: 100,
      },
    },
  };

  return (
    <motion.h2
      ref={ref}
      variants={container}
      initial="hidden"
      animate={isInView ? "visible" : "hidden"}
      className={cn("flex flex-wrap gap-x-2.5 gap-y-1", className)}
    >
      {words.map((word, index) => (
        <div key={index} className="overflow-hidden">
          <motion.span
            variants={child}
            className={cn(
              "inline-block",
              index === gradientWordIndex ? gradientClass : ""
            )}
            // Preserve the space if not the last word for screen readers to not mash words together
            style={{ display: "inline-block", transformOrigin: "bottom left" }}
          >
            {word}
          </motion.span>
        </div>
      ))}
    </motion.h2>
  );
}
