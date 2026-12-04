/**
 * ═══════════════════════════════════════════════════════════════════
 * FILE: frontend/src/design-system/charts/AnimatedPieChart.tsx
 * ═══════════════════════════════════════════════════════════════════
 * PURPOSE: Responsive Donut/Pie Chart component with Recharts
 * WHY: Visualizes category distributions, tier breakdowns, and order statuses
 *      with smooth rotation entry and clean legend presentation.
 * USED BY: Dashboard, Analytics, Copilot inline charts
 * ═══════════════════════════════════════════════════════════════════
 */

// ═══════════════════════════════════════════════════════════════════
// SECTION: Component Definition
// ═══════════════════════════════════════════════════════════════════

import React from 'react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend
} from 'recharts';
import { tokens } from '@/design-system/tokens';

interface AnimatedPieChartProps {
  data: Array<{ name: string; value: number; [key: string]: any }>;
  height?: number;
  innerRadius?: number;
  outerRadius?: number;
}

export const AnimatedPieChart: React.FC<AnimatedPieChartProps> = ({
  data,
  height = 260,
  innerRadius = 55,
  outerRadius = 85,
}) => {
  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Tooltip
            contentStyle={{
              backgroundColor: '#FFFFFF',
              borderRadius: '8px',
              border: '1px solid #E4E4E7',
              boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)',
              fontSize: '12px',
              color: '#18181B',
            }}
            formatter={(value: any) => [new Intl.NumberFormat().format(value), 'Count/Volume']}
          />
          <Legend
            verticalAlign="bottom"
            height={36}
            iconType="circle"
            wrapperStyle={{ fontSize: '12px', color: '#71717A', paddingTop: '10px' }}
          />
          <Pie
            data={data}
            cx="50%"
            cy="45%"
            innerRadius={innerRadius}
            outerRadius={outerRadius}
            paddingAngle={3}
            dataKey="value"
            animationDuration={850}
            animationEasing="ease-out"
          >
            {data.map((_, index) => (
              <Cell
                key={`cell-${index}`}
                fill={tokens.chartPalette[index % tokens.chartPalette.length]}
                stroke="#FFFFFF"
                strokeWidth={2}
              />
            ))}
          </Pie>
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
};
