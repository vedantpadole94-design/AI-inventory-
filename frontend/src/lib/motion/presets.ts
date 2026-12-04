/**
 * ═══════════════════════════════════════════════════════════════════
 * FILE: frontend/src/lib/motion/presets.ts
 * ═══════════════════════════════════════════════════════════════════
 * PURPOSE: Framer Motion Animation Presets and Variants
 * WHY: Provides deterministic, 60fps, high-polish transitions without
 *      jarring bounces, following Linear and Apple HIG standards.
 * USED BY: All animated layout shells, cards, lists, and modal overlays
 * ═══════════════════════════════════════════════════════════════════
 */

import type { Easing, Variants } from 'framer-motion';

// ═══════════════════════════════════════════════════════════════════
// SECTION: Motion Variants
// ═══════════════════════════════════════════════════════════════════

export const ease: Easing = [0.25, 0.1, 0.25, 1.0];

export const durations = {
  fast: 0.15,
  normal: 0.25,
  slow: 0.4,
};

export const pageTransition = {
  initial: { opacity: 0, y: 10 },
  animate: { 
    opacity: 1, 
    y: 0, 
    transition: { duration: 0.25, ease: [0.25, 0.1, 0.25, 1.0] } 
  },
  exit: { 
    opacity: 0, 
    y: -10, 
    transition: { duration: 0.15, ease: "easeIn" } 
  },
};

export const staggerContainer = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.05,
    },
  },
};

export const staggerItem = {
  hidden: { opacity: 0, y: 12 },
  show: { 
    opacity: 1, 
    y: 0, 
    transition: { duration: 0.3, ease: [0.25, 0.1, 0.25, 1.0] } 
  },
};

export const cardHover = {
  rest: { y: 0, transition: { duration: 0.2 } },
  hover: { 
    y: -2, 
    boxShadow: "0 10px 20px -3px rgba(0, 0, 0, 0.06), 0 4px 6px -4px rgba(0, 0, 0, 0.04)",
    transition: { duration: 0.2, ease: "easeOut" } 
  },
};

export const modalScaleFade: Variants = {
  initial: { opacity: 0, scale: 0.96, y: 10 },
  animate: { 
    opacity: 1, 
    scale: 1, 
    y: 0, 
    transition: { duration: 0.22, ease: [0.16, 1, 0.3, 1] } 
  },
  exit: { 
    opacity: 0, 
    scale: 0.96, 
    y: 8, 
    transition: { duration: 0.15, ease: "easeIn" } 
  },
};

export const fadeInUp: Variants = {
  initial: { opacity: 0, y: 12 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.3, ease: 'easeOut' },
  },
  exit: { opacity: 0, y: -8 },
};

export const drawerEnter: Variants = {
  initial: { x: '-100%' },
  animate: { x: 0 },
  exit: { x: '-100%' },
};

export const modalEnter: Variants = modalScaleFade;

export const tabSwitch: Variants = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
};
