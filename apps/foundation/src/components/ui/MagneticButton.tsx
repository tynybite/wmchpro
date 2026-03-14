import { motion, useMotionValue, useSpring, useTransform } from "framer-motion";
import { type ReactNode, useRef, useState } from "react";
import { cn } from "../../lib/utils";

interface MagneticButtonProps {
  children: ReactNode;
  className?: string;
  intensity?: number; // How strongly the button tracks the mouse
  as?: "button" | "a";
  href?: string;
  onClick?: () => void;
}

export function MagneticButton({
  children,
  className,
  intensity = 0.5,
  as = "button",
  href,
  onClick,
}: MagneticButtonProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [isHovered, setIsHovered] = useState(false);

  // Mouse positions relative to the center of the button
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);

  // Smooth springs to trail the actual mouse position
  const springX = useSpring(mouseX, { stiffness: 150, damping: 15, mass: 0.1 });
  const springY = useSpring(mouseY, { stiffness: 150, damping: 15, mass: 0.1 });

  // Map the spring values to translations based on intensity factor
  const x = useTransform(springX, (val) => val * intensity);
  const y = useTransform(springY, (val) => val * intensity);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!ref.current) return;
    const { clientX, clientY } = e;
    const { height, width, left, top } = ref.current.getBoundingClientRect();

    const middleX = clientX - (left + width / 2);
    const middleY = clientY - (top + height / 2);

    mouseX.set(middleX);
    mouseY.set(middleY);
  };

  const handleMouseLeave = () => {
    setIsHovered(false);
    // Return to center
    mouseX.set(0);
    mouseY.set(0);
  };

  const handleMouseEnter = () => {
    setIsHovered(true);
  };

  const Component = as === "a" ? "a" : "button";

  return (
    <motion.div
      ref={ref}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onMouseEnter={handleMouseEnter}
      style={{ x, y }}
      className="inline-block"
    >
      <Component
        href={href}
        onClick={onClick}
        className={cn(
          "inline-flex items-center justify-center relative outline-none transition-colors",
          className
        )}
      >
        {children}
        
        {/* Subtle hover background glow to track with button */}
        {isHovered && (
          <motion.div
            className="absolute inset-0 bg-white/10 rounded-[inherit] pointer-events-none"
            layoutId="highlight"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          />
        )}
      </Component>
    </motion.div>
  );
}
