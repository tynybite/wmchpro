import { motion, useScroll, useTransform } from "framer-motion";
import { useRef } from "react";
import { cn } from "../../lib/utils";

interface ParallaxImageProps {
  src: string;
  alt: string;
  className?: string;
  imageClassName?: string;
  speed?: number; // Parallax speed multiplier. Negative means it moves slower than scroll.
}

export function ParallaxImage({
  src,
  alt,
  className,
  imageClassName,
  speed = -0.15,
}: ParallaxImageProps) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });

  // Transform scroll progress (0 to 1) into a y translation percentage map.
  // When speed is -0.15, the image translates from -15% to +15% of its height as you scroll past it.
  const y = useTransform(
    scrollYProgress,
    [0, 1],
    [`${speed * 100}%`, `${-speed * 100}%`]
  );

  return (
    <div
      ref={ref}
      className={cn("relative overflow-hidden", className)}
    >
      <motion.img
        src={src}
        alt={alt}
        className={cn(
          "absolute inset-0 w-full h-[130%] object-cover object-center",
          imageClassName
        )}
        style={{ y, top: "-15%" }}
      />
    </div>
  );
}
