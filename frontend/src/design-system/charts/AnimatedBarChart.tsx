/**
 * ═══════════════════════════════════════════════════════════════════
 * FILE: frontend/src/design-system/charts/AnimatedBarChart.tsx
 * ═══════════════════════════════════════════════════════════════════
 * PURPOSE: Responsive animated Bar Chart component with Recharts
 * WHY: Renders spend distribution, quality scores, and inventory breakdowns
 *      with smooth bar entry animations and custom tooltips.
 * USED BY: Dashboard, Analytics, Copilot inline charts
 * ═══════════════════════════════════════════════════════════════════
 */

// ═══════════════════════════════════════════════════════════════════
// SECTION: Component Definition
// ═══════════════════════════════════════════════════════════════════

import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell
} from 'recharts';
import { tokens } from '@/design-system/tokens';

interface AnimatedBarChartProps {
  data: Array<{ name: string; value: number; [key: string]: any }>;
  dataKey?: string;
  nameKey?: string;
  height?: number;
  color?: string;
  valuePrefix?: string;
  valueSuffix?: string;
}

export const AnimatedBarChart: React.FC<AnimatedBarChartProps> = ({
  data,
  dataKey = 'value',
  nameKey = 'name',
  height = 260,
  color = tokens.colors.primary,
  valuePrefix = '',
  valueSuffix = '',
}) => {
  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F4F4F5" />
          <XAxis
            dataKey={nameKey}
            tickLine={false}
            axisLine={{ stroke: '#E4E4E7' }}
            tick={{ fill: '#71717A', fontSize: 11 }}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            tick={{ fill: '#71717A', fontSize: 11 }}
            tickFormatter={(val) => `${valuePrefix}${val >= 1000 ? `${(val/1000).toFixed(0)}k` : val}${valueSuffix}`}
          />
          <Tooltip
            cursor={{ fill: '#F4F4F5', opacity: 0.6 }}
            contentStyle={{
              backgroundColor: '#FFFFFF',
              borderRadius: '8px',
              border: '1px solid #E4E4E7',
              boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)',
              fontSize: '12px',
              color: '#18181B',
            }}
            formatter={(value: any) => [
              `${valuePrefix}${new Intl.NumberFormat().format(value)}${valueSuffix}`,
              'Metric'
            ]}
          />
          <Bar
            dataKey={dataKey}
            fill={color}
            radius={[4, 4, 0, 0]}
            animationDuration={900}
            animationEasing="ease-out"
          >
            {data.map((_, index) => (
              <Cell
                key={`cell-${index}`}
                fill={index === 0 ? color : color}
                opacity={0.85 + (index % 2) * 0.15}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};
