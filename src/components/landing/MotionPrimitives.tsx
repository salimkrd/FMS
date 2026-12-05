'use client';

import React from 'react';
import { motion, MotionConfig, type Variants } from 'motion/react';

export const EASE_ENTERPRISE: [number, number, number, number] = [0.16, 1, 0.3, 1];

interface RevealSectionProps {
  children: React.ReactNode;
  className?: string;
  delayMs?: number;
}

export function RevealSection({
  children,
  className = '',
  delayMs = 0,
}: RevealSectionProps) {
  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.05 }}
        transition={{
          duration: 0.52,
          delay: delayMs / 1000,
          ease: EASE_ENTERPRISE,
        }}
        className={className}
      >
        {children}
      </motion.div>
    </MotionConfig>
  );
}

const heroContainerVariants: Variants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.06,
      delayChildren: 0.02,
    },
  },
};

const heroItemVariants: Variants = {
  hidden: { y: 10 },
  visible: {
    y: 0,
    transition: {
      duration: 0.48,
      ease: EASE_ENTERPRISE,
    },
  },
};

export function HeroStagger({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        variants={heroContainerVariants}
        initial="hidden"
        animate="visible"
        className={className}
      >
        {children}
      </motion.div>
    </MotionConfig>
  );
}

export function HeroStaggerItem({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.div variants={heroItemVariants} className={className}>
      {children}
    </motion.div>
  );
}
