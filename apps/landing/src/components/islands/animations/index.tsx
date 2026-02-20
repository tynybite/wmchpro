'use client';
import { useEffect, useRef, useState } from 'react';
import { motion, useInView, useScroll, useTransform } from 'framer-motion';

/**
 * Morphing Blob Component
 * Creates an animated organic shape that morphs, scales, and rotates.
 */
interface MorphingBlobProps {
  color?: string;
  size?: number;
  className?: string;
  delay?: number;
}

export function MorphingBlob({ color = 'hsl(142 76% 36% / 0.15)', size = 600, className = '', delay = 0 }: MorphingBlobProps) {
  return (
    <motion.div
      className={`absolute pointer-events-none rounded-full ${className}`}
      style={{
        width: size,
        height: size,
        backgroundColor: color,
        filter: 'blur(60px)',
      }}
      animate={{
        scale: [1, 1.2, 0.9, 1.1, 1],
        borderRadius: [
          '60% 40% 30% 70% / 60% 30% 70% 40%',
          '30% 60% 70% 40% / 50% 60% 30% 60%',
          '50% 60% 30% 60% / 30% 60% 70% 40%',
          '60% 40% 60% 30% / 70% 30% 50% 60%',
          '60% 40% 30% 70% / 60% 30% 70% 40%',
        ],
        rotate: [0, 90, 180, 270, 360],
      }}
      transition={{
        duration: 20,
        repeat: Infinity,
        ease: 'easeInOut',
        delay,
      }}
    />
  );
}

/**
 * Reveal Component
 * Animates children into view when they scroll into the viewport.
 */
interface RevealProps {
  children: React.ReactNode;
  delay?: number;
  direction?: 'up' | 'down' | 'left' | 'right';
  className?: string;
}

export function Reveal({ children, delay = 0, direction = 'up', className = '' }: RevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: '-50px' });

  const directionMap = {
    up: { y: 30, x: 0 },
    down: { y: -30, x: 0 },
    left: { y: 0, x: 30 },
    right: { y: 0, x: -30 },
  };

  return (
    <motion.div
      ref={ref}
      className={className}
      initial={{ opacity: 0, ...directionMap[direction] }}
      animate={inView ? { opacity: 1, y: 0, x: 0 } : {}}
      transition={{ duration: 0.8, delay, ease: [0.215, 0.61, 0.355, 1] }}
    >
      {children}
    </motion.div>
  );
}

/**
 * Stagger Component
 * Orchestrates staggered animations for its children.
 */
interface StaggerProps {
  children: React.ReactNode;
  delay?: number;
  staggerDelay?: number;
  className?: string;
}

export function Stagger({ children, delay = 0, staggerDelay = 0.1, className = '' }: StaggerProps) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: '-50px' });

  return (
    <motion.div
      ref={ref}
      className={className}
      initial="hidden"
      animate={inView ? 'visible' : 'hidden'}
      variants={{
        visible: { transition: { staggerChildren: staggerDelay, delayChildren: delay } },
        hidden: {},
      }}
    >
      {children}
    </motion.div>
  );
}

export const StaggerItem = ({ children, className = '' }: { children: React.ReactNode; className?: string }) => (
  <motion.div
    className={className}
    variants={{
      hidden: { opacity: 0, y: 40, scale: 0.95 },
      visible: { 
        opacity: 1, 
        y: 0, 
        scale: 1,
        transition: { duration: 0.6, ease: [0.215, 0.61, 0.355, 1] } 
      },
    }}
  >
    {children}
  </motion.div>
);

/**
 * Animated Counter Component
 * smoothly animates a number from 0 to the target value.
 */
interface AnimatedCounterProps {
  end: number; /** @deprecated use value instead */
  value?: number;
  suffix?: string;
  prefix?: string;
  duration?: number;
  className?: string;
}

export function AnimatedCounter({ end, value, suffix = '', prefix = '', duration = 2, className = '' }: AnimatedCounterProps) {
  const targetValue = value ?? end;
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!inView) return;
    
    let startTime: number;
    const animate = (timestamp: number) => {
      if (!startTime) startTime = timestamp;
      const progress = Math.min((timestamp - startTime) / (duration * 1000), 1);
      const easeOut = 1 - Math.pow(1 - progress, 4);
      setCount(Math.floor(targetValue * easeOut));
      if (progress < 1) requestAnimationFrame(animate);
    };
    requestAnimationFrame(animate);
  }, [inView, targetValue, duration]);

  return (
    <span ref={ref} className={className}>
      {prefix}{count}{suffix}
    </span>
  );
}

/**
 * Floating Component
 * Adds a gentle floating animation to its children.
 */
interface FloatingProps {
  children: React.ReactNode;
  amplitude?: number; /** @deprecated use distance instead */
  distance?: number;
  duration?: number;
  delay?: number;
  className?: string;
}

export function Floating({ children, amplitude, distance = 15, duration = 4, delay = 0, className = '' }: FloatingProps) {
  const dist = distance || amplitude || 15;
  return (
    <motion.div
      className={className}
      animate={{
        y: [-dist, dist, -dist],
        rotate: [-2, 2, -2],
      }}
      transition={{
        duration,
        repeat: Infinity,
        ease: 'easeInOut',
        delay,
      }}
    >
      {children}
    </motion.div>
  );
}

/**
 * Magnetic Button Component
 * Creates a magnetic effect where the button follows the cursor.
 */
interface MagneticButtonProps {
  children: React.ReactNode;
  className?: string;
  strength?: number;
}

export function MagneticButton({ children, className = '', strength = 0.4 }: MagneticButtonProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ x: 0, y: 0 });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!ref.current) return;
    const { left, top, width, height } = ref.current.getBoundingClientRect();
    const x = (e.clientX - left - width / 2) * strength;
    const y = (e.clientY - top - height / 2) * strength;
    setPosition({ x, y });
  };

  const handleMouseLeave = () => setPosition({ x: 0, y: 0 });

  return (
    <motion.div
      ref={ref}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      animate={{ x: position.x, y: position.y }}
      transition={{ type: 'spring', stiffness: 150, damping: 15 }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Parallax Section Component
 * Creates a parallax scrolling effect for its children.
 */
interface ParallaxSectionProps {
  children: React.ReactNode;
  speed?: number;
  className?: string;
}

export function ParallaxSection({ children, speed = 0.5, className = '' }: ParallaxSectionProps) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });
  const y = useTransform(scrollYProgress, [0, 1], [100 * speed, -100 * speed]);

  return (
    <motion.div ref={ref} style={{ y }} className={className}>
      {children}
    </motion.div>
  );
}

/**
 * Split Text Component
 * Animates text character by character or word by word.
 */
interface SplitTextProps {
  text?: string;
  children?: string;
  className?: string;
  delay?: number;
  staggerDelay?: number;
  type?: 'chars' | 'words';
}

export function SplitText({ text, children, className = '', delay = 0, staggerDelay = 0.05, type = 'words' }: SplitTextProps) {
  const content = text || children || '';
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-10%" });
  
  const items = type === 'chars' ? content.split('') : content.split(' ');

  return (
    <span ref={ref} className={`inline-flex flex-wrap ${className}`} aria-label={content}>
      {items.map((item, i) => (
        <motion.span
          key={i}
          initial={{ opacity: 0, y: 50, rotateX: -90 }}
          animate={inView ? { opacity: 1, y: 0, rotateX: 0 } : {}}
          transition={{
            duration: 0.8,
            delay: delay + i * staggerDelay,
            ease: [0.215, 0.61, 0.355, 1],
          }}
          className="inline-block origin-top"
          style={{ marginRight: type === 'words' ? '0.3em' : '0' }}
          aria-hidden="true"
        >
          {item}
        </motion.span>
      ))}
    </span>
  );
}

/**
 * Gradient Text Component
 * Renders text with an animated gradient backgrond.
 */
interface GradientTextProps {
  children: React.ReactNode;
  from?: string;
  to?: string;
  className?: string;
  animate?: boolean;
}

export function GradientText({ children, from = 'var(--color-primary-500)', to = 'var(--color-secondary-400)', className = '', animate: shouldAnimate = true }: GradientTextProps) {
  return (
    <motion.span
      className={`inline-block bg-clip-text text-transparent ${className}`}
      style={{
        backgroundImage: `linear-gradient(135deg, ${from}, ${to}, ${from})`,
        backgroundSize: '200% 200%',
      }}
      animate={shouldAnimate ? { backgroundPosition: ['0% 50%', '100% 50%', '0% 50%'] } : {}}
      transition={{ duration: 5, repeat: Infinity, ease: 'linear' }}
    >
      {children}
    </motion.span>
  );
}

/**
 * Cursor Glow Component
 * Adds a glowing effect that follows the cursor.
 */
export function CursorGlow() {
  const [mousePosition, setMousePosition] = useState({ x: 0, y: 0 });
  
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      setMousePosition({ x: e.clientX, y: e.clientY });
    };
    window.addEventListener("mousemove", handleMouseMove);
    return () => window.removeEventListener("mousemove", handleMouseMove);
  }, []);
  
  return (
    <motion.div
      className="pointer-events-none fixed inset-0 z-30"
      animate={{ 
        background: `radial-gradient(600px circle at ${mousePosition.x}px ${mousePosition.y}px, hsl(142 76% 36% / 0.06), transparent 40%)` 
      }}
      transition={{ type: "tween", ease: "linear", duration: 0.1 }}
    />
  );
}

/**
 * Marquee Component
 * Infinite scrolling text/content.
 */
interface MarqueeProps {
  children: React.ReactNode;
  direction?: 'left' | 'right';
  speed?: number;
  className?: string;
}

export function Marquee({ children, direction = 'left', speed = 20, className = '' }: MarqueeProps) {
  return (
    <div className={`flex overflow-hidden whitespace-nowrap ${className}`}>
      <motion.div
        className="flex gap-4"
        initial={{ x: direction === 'left' ? 0 : '-50%' }}
        animate={{ x: direction === 'left' ? '-50%' : 0 }}
        transition={{
          duration: speed,
          repeat: Infinity,
          ease: "linear",
        }}
      >
        {children}
        {children}
        {children}
        {children}
      </motion.div>
    </div>
  );
}
