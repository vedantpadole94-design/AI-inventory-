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
import { analyticsApi } from '@/services/api';
import { Card, CardHeader } from '@/design-system/components/Card';
import { Skeleton } from '@/design-system/components/Skeleton';
import { AnimatedBarChart } from '@/design-system/charts/AnimatedBarChart';
import { AnimatedPieChart } from '@/design-system/charts/AnimatedPieChart';
import { AnimatedLineChart } from '@/design-system/charts/AnimatedLineChart';

export const AnalyticsPage: React.FC = () => {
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

  const { data: commodities, isLoading: commLoading } = useQuery({
    queryKey: ['analytics-commodities'],
    queryFn: () => analyticsApi.getCommodityPrices(),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-zinc-900">Procurement Analytics</h1>
        <p className="text-xs text-zinc-500 mt-0.5">
          Macro spend concentration, industry exposure, and vendor quality yields
        </p>
      </div>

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
