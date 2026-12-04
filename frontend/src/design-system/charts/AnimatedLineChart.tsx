/**
 * ═══════════════════════════════════════════════════════════════════
 * FILE: frontend/src/design-system/charts/AnimatedLineChart.tsx
 * ═══════════════════════════════════════════════════════════════════
 * PURPOSE: Responsive animated Area/Line Chart component with Recharts
 * WHY: Renders price trends, ML commodity forecasts, and delivery scores
 *      with high visual fidelity and gradient fill under the curve.
 * USED BY: Dashboard, Analytics, Forecasting, Copilot inline charts
 * ═══════════════════════════════════════════════════════════════════
 */

// ═══════════════════════════════════════════════════════════════════
// SECTION: Component Definition
// ═══════════════════════════════════════════════════════════════════

import React from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid
} from 'recharts';
import { tokens } from '@/design-system/tokens';

interface AnimatedLineChartProps {
  data: Array<Record<string, any>>;
  dataKey: string;
  secondaryDataKey?: string;
  secondaryLabel?: string;
  secondaryColor?: string;
  nameKey?: string;
  lowerBoundKey?: string;
  upperBoundKey?: string;
  height?: number;
  color?: string;
  valuePrefix?: string;
  valueSuffix?: string;
}

export const AnimatedLineChart: React.FC<AnimatedLineChartProps> = ({
  data,
  dataKey,
  secondaryDataKey,
  secondaryLabel = 'Historical',
  secondaryColor = '#71717A',
  nameKey = 'date',
  lowerBoundKey,
  upperBoundKey,
  height = 260,
  color = tokens.colors.primary,
  valuePrefix = '',
  valueSuffix = '',
}) => {
  const gradientId = `line-grad-${dataKey.replace(/\s+/g, '')}`;

  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={color} stopOpacity={0.25} />
              <stop offset="95%" stopColor={color} stopOpacity={0.0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F4F4F5" />
          <XAxis
            dataKey={nameKey}
            tickLine={false}
            axisLine={{ stroke: '#E4E4E7' }}
            tick={{ fill: '#71717A', fontSize: 11 }}
            tickFormatter={(val) => String(val).slice(-5)} // show MM-DD
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            tick={{ fill: '#71717A', fontSize: 11 }}
            tickFormatter={(val) => `${valuePrefix}${val >= 1000 ? `${(val/1000).toFixed(0)}k` : val}${valueSuffix}`}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: '#FFFFFF',
              borderRadius: '8px',
              border: '1px solid #E4E4E7',
              boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)',
              fontSize: '12px',
              color: '#18181B',
            }}
            formatter={(value: any, name: string) => [
              `${valuePrefix}${new Intl.NumberFormat().format(value)}${valueSuffix}`,
              name === dataKey ? 'Forecast' : name === secondaryDataKey ? secondaryLabel : name
            ]}
          />
          {secondaryDataKey && (
            <Area
              type="monotone"
              dataKey={secondaryDataKey}
              name={secondaryLabel}
              stroke={secondaryColor}
              strokeWidth={2}
              fill="transparent"
              connectNulls
              dot={false}
            />
          )}
          {/* Upper/Lower confidence band if supplied */}
          {upperBoundKey && (
            <Area
              type="monotone"
              dataKey={upperBoundKey}
              stroke="transparent"
              fill={color}
              fillOpacity={0.08}
            />
          )}
          {lowerBoundKey && (
            <Area
              type="monotone"
              dataKey={lowerBoundKey}
              stroke="transparent"
              fill="#FFFFFF"
              fillOpacity={1}
            />
          )}
          <Area
            type="monotone"
            dataKey={dataKey}
            stroke={color}
            strokeWidth={2.2}
            fillOpacity={1}
            fill={`url(#${gradientId})`}
            animationDuration={1000}
            animationEasing="ease-out"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
};
