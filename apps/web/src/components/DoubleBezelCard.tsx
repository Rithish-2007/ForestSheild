import { motion, useReducedMotion } from 'motion/react';
import type { ReactNode } from 'react';

interface DoubleBezelCardProps {
  children: ReactNode;
  className?: string;
  innerClassName?: string;
  delay?: number;
}

export function DoubleBezelCard({
  children,
  className = '',
  innerClassName = '',
  delay = 0,
}: DoubleBezelCardProps) {
  const reduce = useReducedMotion();

  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.55,
        delay,
        ease: [0.32, 0.72, 0, 1],
      }}
      className={`rounded-[22px] bg-[#F3F6F1]/[0.03] p-1.5 ring-1 ring-[#F3F6F1]/10 ${className}`}
    >
      <div
        className={`h-full rounded-[16px] bg-[#111F18] shadow-[inset_0_1px_0_rgba(243,246,241,0.08)] ${innerClassName}`}
      >
        {children}
      </div>
    </motion.div>
  );
}
