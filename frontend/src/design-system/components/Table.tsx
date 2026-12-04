/**
 * ═══════════════════════════════════════════════════════════════════
 * FILE: frontend/src/design-system/components/Table.tsx
 * ═══════════════════════════════════════════════════════════════════
 * PURPOSE: Data table primitives with subtle zebra styling and hover states
 * WHY: High-density, readable enterprise tabular display.
 * USED BY: Suppliers, Orders, Inventory, and Admin tables
 * ═══════════════════════════════════════════════════════════════════
 */

import React from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

export type Column<T> = {
  key: keyof T | string;
  header: string;
  align?: 'left' | 'center' | 'right';
  render?: (row: T) => React.ReactNode;
  sortable?: boolean;
};

export const Table: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className }) => (
  <div className="data-table-wrap w-full overflow-x-auto rounded-xl border border-zinc-200/80 bg-white">
    <table className={cn("w-full text-left border-collapse text-[13px]", className)}>
      {children}
    </table>
  </div>
);

export const TableHead: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className }) => (
  <thead className={cn("data-table-head sticky top-0 z-10 bg-zinc-50 border-b border-zinc-200/80 text-[10px] font-semibold text-zinc-500 uppercase tracking-[.08em]", className)}>
    {children}
  </thead>
);

export const TableBody: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className }) => (
  <motion.tbody
    initial="hidden"
    animate="show"
    variants={{ hidden: {}, show: { transition: { staggerChildren: 0.05 } } }}
    className={cn("divide-y divide-zinc-100", className)}
  >
    {children}
  </motion.tbody>
);

export const TableRow: React.FC<{ children: React.ReactNode; className?: string; onClick?: () => void }> = ({
  children,
  className,
  onClick
}) => (
  <motion.tr
    variants={{
      hidden: { opacity: 0, y: 8 },
      show: { opacity: 1, y: 0, transition: { duration: 0.25, ease: [0.22, 1, 0.36, 1] } },
    }}
    onClick={onClick}
    className={cn(
      "hover:bg-indigo-50/40 transition-colors",
      onClick && "cursor-pointer",
      className
    )}
  >
    {children}
  </motion.tr>
);

export const TableHeaderCell: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className }) => (
  <th className={cn("px-4 py-3.5 font-semibold whitespace-nowrap", className)}>
    {children}
  </th>
);

export const TableCell: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className }) => (
  <td className={cn("px-4 py-3.5 text-zinc-700", className)}>
    {children}
  </td>
);
