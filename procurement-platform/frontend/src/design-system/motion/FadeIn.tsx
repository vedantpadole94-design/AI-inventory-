/**
 * ═══════════════════════════════════════════════════════════════════
 * FILE: frontend/src/design-system/motion/FadeIn.tsx
 * ═══════════════════════════════════════════════════════════════════
 * PURPOSE: Framer Motion Fade-In Container Component
 * WHY: Provides standard fade and slide entrance for layout blocks.
 * USED BY: Page sections, cards, modals
 * ═══════════════════════════════════════════════════════════════════
 */

import React from 'react';
import { motion } from 'framer-motion';

interface FadeInProps {
  children: React.ReactNode;
  delay?: number;
  duration?: number;
  yOffset?: number;
  className?: string;
}

export const FadeIn: React.FC<FadeInProps> = ({
  children,
  delay = 0,
  duration = 0.3,
  yOffset = 8,
  className = '',
}) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: yOffset }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -yOffset }}
      transition={{ duration, delay, ease: [0.25, 0.1, 0.25, 1.0] }}
      className={className}
    >
      {children}
    </motion.div>
  );
};
