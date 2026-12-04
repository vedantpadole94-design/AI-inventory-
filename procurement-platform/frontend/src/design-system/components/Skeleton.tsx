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

export interface SkeletonProps {
  className?: string;
  width?: React.CSSProperties['width'];
  height?: React.CSSProperties['height'];
}

export const Skeleton: React.FC<SkeletonProps> = ({ className, width, height }) => (
  <div
    aria-hidden="true"
    className={cn('animate-pulse rounded-md bg-zinc-200/80', className)}
    style={{ width, height }}
  />
);

export const StatCardSkeleton: React.FC = () => (
  <div className="space-y-3 rounded-xl bg-white p-6">
    <Skeleton className="rounded" height={20} width="40%" />
    <Skeleton className="rounded" height={32} width="60%" />
    <Skeleton className="rounded" height={16} width="80%" />
  </div>
);

export const ChartSkeleton: React.FC = () => (
  <div className="rounded-xl bg-white p-6">
    <Skeleton className="mb-4 rounded" height={24} width="30%" />
    <Skeleton className="w-full rounded" height={280} />
  </div>
);

export const TableSkeleton: React.FC<{ rows?: number }> = ({ rows = 8 }) => (
  <div className="space-y-2">
    {Array.from({ length: Math.max(0, rows) }, (_, index) => (
      <Skeleton key={index} className="w-full rounded" height={52} />
    ))}
  </div>
);
