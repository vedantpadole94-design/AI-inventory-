/**
 * ═══════════════════════════════════════════════════════════════════
 * FILE: frontend/src/design-system/components/Card.tsx
 * ═══════════════════════════════════════════════════════════════════
 * PURPOSE: Surface card container with optional interactive hover lift
 * WHY: Foundation of Linear-inspired clean white layout cards.
 * USED BY: Dashboard KPI cards, chart wrappers, analytic panes
 * ═══════════════════════════════════════════════════════════════════
 */

import React from 'react';
import { motion, HTMLMotionProps } from 'framer-motion';
import { cn } from '@/lib/utils';
import { cardHover } from '@/lib/motion/presets';

interface CardProps extends HTMLMotionProps<"div"> {
  hoverEffect?: boolean;
  children: React.ReactNode;
}

export const Card: React.FC<CardProps> = ({
  hoverEffect = false,
  children,
  className,
  ...props
}) => {
  return (
    <motion.div
      variants={hoverEffect ? cardHover : undefined}
      initial="rest"
      whileHover={hoverEffect ? "hover" : undefined}
      className={cn(
        "surface-card rounded-2xl border border-zinc-200/80 bg-white p-5 shadow-xs transition-shadow duration-200",
        className
      )}
      {...props}
    >
      {children}
    </motion.div>
  );
};

export const CardHeader: React.FC<{ title: string; subtitle?: string; action?: React.ReactNode; className?: string }> = ({
  title,
  subtitle,
  action,
  className = ''
}) => (
  <div className={cn("flex items-start justify-between mb-4 pb-1", className)}>
    <div>
      <h3 className="text-sm font-semibold text-zinc-900 tracking-tight">{title}</h3>
      {subtitle && <p className="text-xs text-zinc-500 mt-0.5">{subtitle}</p>}
    </div>
    {action && <div className="shrink-0">{action}</div>}
  </div>
);

export const CardBody: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className,
}) => <div className={cn('p-0', className)}>{children}</div>;

export const CardFooter: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className,
}) => <div className={cn('border-t border-zinc-200/80 pt-4', className)}>{children}</div>;
