/**
 * ═══════════════════════════════════════════════════════════════════
 * FILE: frontend/src/design-system/components/Input.tsx
 * ═══════════════════════════════════════════════════════════════════
 * PURPOSE: Text input primitive with label, icon, and error states
 * WHY: Provides consistent typography, focus rings, and validation styling.
 * USED BY: Filter bars, modals, settings form, authentication screens
 * ═══════════════════════════════════════════════════════════════════
 */

import React from 'react';
import { cn } from '@/lib/utils';

export interface InputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'prefix' | 'suffix'> {
  label?: string;
  error?: string;
  icon?: React.ReactNode;
  prefix?: React.ReactNode;
  suffix?: React.ReactNode;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(({
  label,
  error,
  icon,
  prefix,
  suffix,
  className,
  id,
  ...props
}, ref) => {
  const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

  return (
    <div className="w-full space-y-1.5">
      {label && (
        <label htmlFor={inputId} className="block text-xs font-medium text-zinc-700">
          {label}
        </label>
      )}
      <div className="relative rounded-lg shadow-2xs">
        {(prefix || icon) && (
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-zinc-400">
            {prefix ?? icon}
          </div>
        )}
        {suffix && (
          <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-zinc-400">
            {suffix}
          </div>
        )}
        <input
          ref={ref}
          id={inputId}
          className={cn(
            "block w-full rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 transition-colors focus:border-indigo-600 focus:outline-none focus:ring-1 focus:ring-indigo-600 disabled:cursor-not-allowed disabled:bg-zinc-50 disabled:text-zinc-400",
            (icon || prefix) && "pl-9",
            suffix && "pr-9",
            error && "border-rose-500 focus:border-rose-500 focus:ring-rose-500",
            className
          )}
          {...props}
        />
      </div>
      {error && (
        <p className="text-xs text-rose-600 mt-1 font-medium">{error}</p>
      )}
    </div>
  );
});

Input.displayName = 'Input';
