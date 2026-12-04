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
import { motion, useSpring, useTransform } from 'framer-motion';

interface CountUpProps {
  value: number;
  duration?: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  className?: string;
}

/**
 * @param {CountUpProps} props - Numeric value, formatting, and duration
 * @returns {JSX.Element} Animated counting number
 * @example <CountUp value={1240000} prefix="$" decimals={2} />
 */
export const CountUp: React.FC<CountUpProps> = ({
  value,
  duration = 1.2,
  prefix = '',
  suffix = '',
  decimals = 0,
  className = '',
}) => {
  const [displayValue, setDisplayValue] = useState(0);

  const spring = useSpring(0, {
    duration: duration * 1000,
    bounce: 0,
  });

  const formatted = useTransform(spring, (latest) => {
    return latest.toFixed(decimals);
  });

  useEffect(() => {
    spring.set(value);
  }, [value, spring]);

  useEffect(() => {
    return formatted.on("change", (latest) => {
      setDisplayValue(Number(latest));
    });
  }, [formatted]);

  const formattedString = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(displayValue);

  return (
    <span className={`font-mono tabular-nums ${className}`}>
      {prefix}{formattedString}{suffix}
    </span>
  );
};
