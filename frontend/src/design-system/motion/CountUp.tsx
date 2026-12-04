/**
 * ═══════════════════════════════════════════════════════════════════
 * FILE: frontend/src/design-system/motion/CountUp.tsx
 * ═══════════════════════════════════════════════════════════════════
 * PURPOSE: Animated Stat Count-Up Component
 * WHY: Renders KPI figures with a smooth 60fps counting interpolation
 *      on mount or update, giving the UI an executive polish.
 * USED BY: Dashboard KPI cards, risk scores, summary widgets
 * ═══════════════════════════════════════════════════════════════════
 */

// ═══════════════════════════════════════════════════════════════════
// SECTION: Component Definition
// ═══════════════════════════════════════════════════════════════════

import React, { useEffect, useState } from 'react';
import { useSpring, useTransform } from 'framer-motion';

export interface CountUpProps {
  value?: number;
  to?: number;
  duration?: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  formatter?: (value: number) => string;
  className?: string;
}

/**
 * @param {CountUpProps} props - Numeric value, formatting, and duration
 * @returns {JSX.Element} Animated counting number
 * @example <CountUp value={1240000} prefix="$" decimals={2} />
 */
export const CountUp: React.FC<CountUpProps> = ({
  value,
  to,
  duration = 1.2,
  prefix = '',
  suffix = '',
  decimals = 0,
  formatter,
  className = '',
}) => {
  const [displayValue, setDisplayValue] = useState(0);
  const targetValue = value ?? to ?? 0;

  const spring = useSpring(0, {
    duration: duration * 1000,
    bounce: 0,
  });

  const formatted = useTransform(spring, (latest) => {
    return latest.toFixed(decimals);
  });

  useEffect(() => {
    spring.set(targetValue);
  }, [targetValue, spring]);

  useEffect(() => {
    return formatted.on("change", (latest) => {
      setDisplayValue(Number(latest));
    });
  }, [formatted]);

  const formattedString = formatter
    ? formatter(displayValue)
    : new Intl.NumberFormat('en-US', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      }).format(displayValue);

  return (
    <span className={`font-mono tabular-nums ${className}`}>
      {prefix}{formattedString}{suffix}
    </span>
  );
};
