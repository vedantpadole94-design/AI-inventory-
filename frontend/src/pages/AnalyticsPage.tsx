/**
 * ═══════════════════════════════════════════════════════════════════
 * FILE: frontend/src/pages/AnalyticsPage.tsx
 * ═══════════════════════════════════════════════════════════════════
 * PURPOSE: Advanced Multi-Dimensional Procurement Analytics Dashboard
 * WHY: Renders category spend distribution, industry allocations,
 *      and vendor scorecard performance for strategic decision makers.
 * USED BY: frontend/src/routes/index.tsx
 * ═══════════════════════════════════════════════════════════════════
 */

// ═══════════════════════════════════════════════════════════════════
// SECTION: Imports and Setup
// ═══════════════════════════════════════════════════════════════════

import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { analyticsApi, suppliersApi } from '@/services/api';
import { Card, CardHeader } from '@/design-system/components/Card';
import { Skeleton } from '@/design-system/components/Skeleton';
import { CountUp } from '@/design-system/motion/CountUp';
import { StaggerGroup, StaggerItem } from '@/design-system/motion/Stagger';
import { AnimatedBarChart } from '@/design-system/charts/AnimatedBarChart';
import { AnimatedPieChart } from '@/design-system/charts/AnimatedPieChart';

export const AnalyticsPage: React.FC = () => {
  const { data: kpiResponse, isLoading: kpisLoading } = useQuery({
    queryKey: ['analytics-kpis'],
    queryFn: () => analyticsApi.getKPIs(),
  });

  const { data: suppliers, isLoading: suppliersLoading } = useQuery({
    queryKey: ['analytics-suppliers'],
    queryFn: () => suppliersApi.getAll(),
  });

  const { data: spendByTier, isLoading: tierLoading } = useQuery({
    queryKey: ['analytics-spend-tier'],
    queryFn: () => analyticsApi.getSpendByTier(),
  });

  const { data: spendByIndustry, isLoading: indLoading } = useQuery({
    queryKey: ['analytics-spend-industry'],
    queryFn: () => analyticsApi.getSpendByIndustry(),
  });

  const { data: scorecards, isLoading: scoreLoading } = useQuery({
    queryKey: ['analytics-scorecards'],
    queryFn: () => analyticsApi.getSupplierScorecards(),
  });

  const totalSpend = Number(kpiResponse?.kpis.find((kpi) => kpi.id === 'total_spend')?.value ?? 0);
  const averageDeliveryDays = suppliers?.length
    ? suppliers.reduce((total, supplier) => total + supplier.lead_time_days, 0) / suppliers.length
    : 0;
  const totalSuppliers = Number(kpiResponse?.kpis.find((kpi) => kpi.id === 'total_suppliers')?.value ?? suppliers?.length ?? 0);
  const activeOrders = Number(kpiResponse?.kpis.find((kpi) => kpi.id === 'active_orders')?.value ?? 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-zinc-900">Procurement Analytics</h1>
        <p className="text-xs text-zinc-500 mt-0.5">
          Macro spend concentration, industry exposure, and vendor quality yields
        </p>
      </div>

      <StaggerGroup className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'Total procurement spend', value: totalSpend, prefix: '$', suffix: '', loading: kpisLoading },
          { label: 'Average delivery time', value: averageDeliveryDays, prefix: '', suffix: ' days', loading: suppliersLoading, decimals: 1 },
          { label: 'Active suppliers', value: totalSuppliers, prefix: '', suffix: '', loading: kpisLoading },
          { label: 'Active orders', value: activeOrders, prefix: '', suffix: '', loading: kpisLoading },
        ].map((metric) => (
          <StaggerItem key={metric.label}>
            {metric.loading ? <Skeleton className="h-28 rounded-xl" /> : (
              <Card hoverEffect>
                <p className="text-xs font-medium text-zinc-500">{metric.label}</p>
                <p className="mt-3 text-2xl font-bold tracking-tight text-zinc-900">
                  <CountUp value={metric.value} prefix={metric.prefix} suffix={metric.suffix} decimals={'decimals' in metric ? metric.decimals : 0} />
                </p>
              </Card>
            )}
          </StaggerItem>
        ))}
      </StaggerGroup>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Spend by Industry Bar Chart */}
        <Card className="lg:col-span-7">
          <CardHeader
            title="Spend Allocation by Industry"
            subtitle="Capital exposure across manufacturing and component sectors"
          />
          {indLoading ? (
            <Skeleton className="h-64 w-full" />
          ) : spendByIndustry ? (
            <AnimatedBarChart
              data={spendByIndustry.map((i) => ({ name: i.industry, value: i.spend }))}
              valuePrefix="$"
              color="#4F46E5"
              height={270}
            />
          ) : null}
        </Card>

        {/* Spend by Tier Donut Chart */}
        <Card className="lg:col-span-5">
          <CardHeader
            title="Supplier Tier Concentration"
            subtitle="Tier 1 strategic reliance vs Tier 2 operational flexibility"
          />
          {tierLoading ? (
            <Skeleton className="h-64 w-full" />
          ) : spendByTier ? (
            <AnimatedPieChart
              data={spendByTier.map((t) => ({ name: t.tier, value: t.spend }))}
              height={270}
            />
          ) : null}
        </Card>
      </div>

      {/* Supplier Scorecards: Quality vs Delivery Rate */}
      <Card>
        <CardHeader
          title="Vendor Quality vs Delivery Reliability"
          subtitle="Cross-comparison of SLA delivery rate against defect-free inspection scores"
        />
        {scoreLoading ? (
          <Skeleton className="h-64 w-full" />
        ) : scorecards ? (
          <AnimatedBarChart
            data={scorecards.map((s) => ({
              name: s.name.split(' ')[0],
              value: s.quality,
            }))}
            valueSuffix="%"
            color="#059669"
            height={280}
          />
        ) : null}
      </Card>
    </div>
  );
};
