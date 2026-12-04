/**
 * ═══════════════════════════════════════════════════════════════════
 * FILE: frontend/src/design-system/motion/Stagger.tsx
 * ═══════════════════════════════════════════════════════════════════
 * PURPOSE: Staggered animation containers for lists, tables, and grids
 * WHY: Creates an ordered cascading entry animation across items.
 * USED BY: Table rows, KPI card grids, supplier lists
 * ═══════════════════════════════════════════════════════════════════
 */

import React from 'react';
import { motion } from 'framer-motion';
import { staggerContainer, staggerItem } from '@/lib/motion/presets';

interface StaggerGroupProps {
  children: React.ReactNode;
  className?: string;
}

export const StaggerGroup: React.FC<StaggerGroupProps> = ({ children, className = '' }) => {
  return (
    <motion.div
      variants={staggerContainer}
      initial="hidden"
      animate="show"
      className={className}
    >
      {children}
    </motion.div>
  );
};

export const StaggerItem: React.FC<StaggerGroupProps> = ({ children, className = '' }) => {
  return (
    <motion.div variants={staggerItem} className={className}>
      {children}
    </motion.div>
  );
};
