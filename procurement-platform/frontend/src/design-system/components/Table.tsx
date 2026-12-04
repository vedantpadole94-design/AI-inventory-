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
import { cn } from '@/lib/utils';

export const Table: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className }) => (
  <div className="w-full overflow-x-auto rounded-lg border border-zinc-200/80 bg-white">
    <table className={cn("w-full text-left border-collapse text-sm", className)}>
      {children}
    </table>
  </div>
);

export const TableHead: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className }) => (
  <thead className={cn("bg-zinc-50 border-b border-zinc-200/80 text-xs font-medium text-zinc-500 uppercase tracking-wider", className)}>
    {children}
  </thead>
);

export const TableBody: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className }) => (
  <tbody className={cn("divide-y divide-zinc-100", className)}>
    {children}
  </tbody>
);

export const TableRow: React.FC<{ children: React.ReactNode; className?: string; onClick?: () => void }> = ({
  children,
  className,
  onClick
}) => (
  <tr
    onClick={onClick}
    className={cn(
      "hover:bg-zinc-50/70 transition-colors",
      onClick && "cursor-pointer",
      className
    )}
  >
    {children}
  </tr>
);

export const TableHeaderCell: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className }) => (
  <th className={cn("px-4 py-3 font-semibold", className)}>
    {children}
  </th>
);

export const TableCell: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className }) => (
  <td className={cn("px-4 py-3 text-zinc-700", className)}>
    {children}
  </td>
);
