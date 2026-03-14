import { motion, useInView } from "framer-motion";
import { type ReactNode, useRef } from "react";
import { cn } from "../../lib/utils";

interface RevealGroupProps {
  children: ReactNode;
  className?: string;
  delay?: number;
  staggerDelay?: number;
  yOffset?: number;
}

export function RevealGroup({
  children,
  className,
  delay = 0,
  staggerDelay = 0.1,
  yOffset = 40,
}: RevealGroupProps) {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: "-10% 0px" });

  const container = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: staggerDelay,
        delayChildren: delay,
      },
    },
  };

  return (
    <motion.div
      ref={ref}
      variants={container}
      initial="hidden"
      animate={isInView ? "visible" : "hidden"}
      className={className}
    >
      {children}
    </motion.div>
  );
}

interface RevealItemProps {
  children: ReactNode;
  className?: string;
  yOffset?: number;
  scale?: number;
}

export function RevealItem({
  children,
  className,
  yOffset = 30,
  scale = 1,
}: RevealItemProps) {
  const item = {
    hidden: { opacity: 0, y: yOffset, scale },
    visible: {
      opacity: 1,
      y: 0,
      scale: 1,
      transition: {
        type: "spring",
        damping: 15,
        stiffness: 100,
      },
    },
  };

  return (
    <motion.div variants={item} className={className}>
      {children}
    </motion.div>
  );
}
