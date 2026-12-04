/**
 * ═══════════════════════════════════════════════════════════════════
 * FILE: frontend/src/lib/utils.ts
 * ═══════════════════════════════════════════════════════════════════
 * PURPOSE: Class merging and styling utility
 * WHY: Combines clsx and tailwind-merge to avoid Tailwind class conflicts.
 * USED BY: All design-system components
 * ═══════════════════════════════════════════════════════════════════
 */

import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount: number, currency: string = "USD"): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatNumber(num: number): string {
  return new Intl.NumberFormat("en-US").format(num);
}
