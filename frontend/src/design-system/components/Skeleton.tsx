/**
 * ═══════════════════════════════════════════════════════════════════
 * FILE: frontend/src/design-system/components/Skeleton.tsx
 * ═══════════════════════════════════════════════════════════════════
 * PURPOSE: Skeleton loader placeholders for data fetching
 * WHY: Prevents jarring layout shifts while TanStack Query fetches data.
 * USED BY: Dashboard cards, table loading states, charts
 * ═══════════════════════════════════════════════════════════════════
 */

import React from 'react';
import { cn } from '@/lib/utils';

export const Skeleton: React.FC<{ className?: string }> = ({ className }) => (
  <div className={cn("animate-pulse rounded-md bg-zinc-200/80", className)} />
);
