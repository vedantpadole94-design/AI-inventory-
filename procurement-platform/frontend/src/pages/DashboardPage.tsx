/**
 * ═══════════════════════════════════════════════════════════════════
 * FILE: frontend/src/pages/DashboardPage.tsx
 * ═══════════════════════════════════════════════════════════════════
 * PURPOSE: Role-Aware Executive Dashboard & Operational Command Center
 * WHY: Delivers tailored analytics based on user role:
 *      - WORKER: Warehouse stock metrics & reorder notifications
 *      - ANALYST / MANAGER / OWNER: Full multi-tier procurement analytics,
 *        3D supply chain topology, spend charts, and KPI count-ups.
 * USED BY: frontend/src/routes/index.tsx
 * ═══════════════════════════════════════════════════════════════════
 */

// ═══════════════════════════════════════════════════════════════════
// SECTION: Imports and Setup
// ═══════════════════════════════════════════════════════════════════

import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  ArrowRight,
  ShieldCheck,
  Package,
  Layers,
  Sparkles,
  Bot
} from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { analyticsApi, suppliersApi, inventoryApi } from '@/services/api';
import { Card, CardHeader } from '@/design-system/components/Card';
import { Button } from '@/design-system/components/Button';
import { Badge } from '@/design-system/components/Badge';
import { Skeleton } from '@/design-system/components/Skeleton';
import { CountUp } from '@/design-system/motion/CountUp';
import { StaggerGroup, StaggerItem } from '@/design-system/motion/Stagger';
import { AnimatedBarChart } from '@/design-system/charts/AnimatedBarChart';
import { AnimatedPieChart } from '@/design-system/charts/AnimatedPieChart';
import { SupplyChainGlobe } from '@/components/three/SupplyChainGlobe';

export const DashboardPage: React.FC = () => {
  const { user } = useAuthStore();
  const isWorker = user?.role === 'WORKER';

  // 1. Fetch KPIs
  const { data: kpiResponse, isLoading: kpiLoading } = useQuery({
    queryKey: ['dashboard-kpis', user?.role],
    queryFn: () => analyticsApi.getKPIs(),
  });

  // 2. Fetch Spend by Tier (Non-workers only)
  const { data: spendByTier, isLoading: tierLoading } = useQuery({
    queryKey: ['spend-by-tier'],
    queryFn: () => analyticsApi.getSpendByTier(),
    enabled: !isWorker,
  });

  // 3. Fetch Suppliers for top spenders (Non-workers only)
  const { data: suppliers, isLoading: suppLoading } = useQuery({
    queryKey: ['dashboard-suppliers'],
    queryFn: () => suppliersApi.getAll(),
    enabled: !isWorker,
  });

  // 4. Fetch Inventory Items for critical alerts
  const { data: inventoryItems, isLoading: invLoading } = useQuery({
    queryKey: ['dashboard-inventory'],
    queryFn: () => inventoryApi.getAll(),
  });

  const lowStockItems = inventoryItems?.filter((i) => i.stock_level <= i.reorder_point) || [];

  return (
    <div className="space-y-6">
      {/* ─── EXECUTIVE GREETING & ROLE HEADER ─── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-zinc-900">
            Welcome back, {user?.full_name.split(' ')[0]}
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            {isWorker
              ? 'Warehouse Inventory Management View • Authorized for Stock & Replenishment'
              : 'SmartProcure Enterprise Intelligence • Real-time Procurement Cockpit'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {!isWorker && (
            <Link to="/copilot">
              <Button variant="outline" size="sm" icon={<Bot className="w-3.5 h-3.5 text-indigo-600" />}>
                Ask AI Copilot
              </Button>
            </Link>
          )}
          <Link to="/inventory">
            <Button variant="primary" size="sm" icon={<Package className="w-3.5 h-3.5" />}>
              View Inventory
            </Button>
          </Link>
        </div>
      </div>

      {/* ─── 3D GLOBAL LOGISTICS HERO BANNER (FOR ANALYSTS/MANAGERS/OWNERS) ─── */}
      {!isWorker && (
        <Card className="relative overflow-hidden border-indigo-100/80 bg-gradient-to-r from-white via-indigo-50/20 to-white p-0">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-center">
            <div className="p-6 lg:col-span-7 space-y-3">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200/60 text-xs font-medium">
                <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                <span>NVIDIA Nemotron AI &amp; Predictive Analytics Live</span>
              </div>
              <h2 className="text-lg font-bold text-zinc-900 tracking-tight">
                Global Multi-Tier Supply Chain Network
              </h2>
              <p className="text-xs text-zinc-600 leading-relaxed max-w-xl">
                Continuous telemetry across tier-1 semiconductor fabrication, raw alloy mills, and precision optics.
                7 active ML models forecasting shipping variance, commodity indices, and optimal buffer stock.
              </p>
              <div className="flex items-center gap-4 pt-1 text-xs font-mono text-zinc-500">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  6 Global Nodes Active
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-indigo-500" />
                  95.0% Target SLA
                </span>
              </div>
            </div>

            {/* 3D Canvas Container */}
            <div className="lg:col-span-5 h-64 lg:h-72 w-full flex items-center justify-center">
              <SupplyChainGlobe />
            </div>
          </div>
        </Card>
      )}

      {/* ─── KPI CARDS GRID ─── */}
      <StaggerGroup className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {kpiLoading ? (
          Array.from({ length: isWorker ? 3 : 6 }).map((_, idx) => (
            <Skeleton key={idx} className="h-28 rounded-xl" />
          ))
        ) : (
          kpiResponse?.kpis.map((kpi) => (
            <StaggerItem key={kpi.id}>
              <Card hoverEffect className="relative overflow-hidden">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-medium text-zinc-500">{kpi.label}</span>
                  {kpi.alert && (
                    <Badge variant="rose" size="sm">
                      Action Required
                    </Badge>
                  )}
                </div>

                <div className="text-2xl font-bold tracking-tight text-zinc-900 my-1">
                  {typeof kpi.value === 'number' ? (
                    <CountUp
                      value={kpi.value}
                      prefix={kpi.prefix || ''}
                      suffix={kpi.suffix || ''}
                      decimals={kpi.prefix === '$' ? 0 : 0}
                    />
                  ) : (
                    kpi.value
                  )}
                </div>

                {kpi.change && (
                  <div className="flex items-center gap-1 text-[11px] font-medium text-zinc-500 mt-1">
                    {kpi.trend === 'up' && <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />}
                    {kpi.trend === 'down' && <TrendingDown className="w-3.5 h-3.5 text-rose-600" />}
                    <span>{kpi.change}</span>
                  </div>
                )}
              </Card>
            </StaggerItem>
          ))
        )}
      </StaggerGroup>

      {/* ─── CHARTS & OPERATIONAL PANELS (NON-WORKERS) ─── */}
      {!isWorker && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Top Suppliers by Spend Bar Chart */}
          <Card className="lg:col-span-7">
            <CardHeader
              title="Top Suppliers by Committed Spend"
              subtitle="Active contract allocations across tier-1 and tier-2 vendors"
              action={
                <Link to="/suppliers" className="text-xs font-medium text-indigo-600 hover:text-indigo-800 flex items-center gap-1">
                  View all <ArrowRight className="w-3 h-3" />
                </Link>
              }
            />
            {suppLoading ? (
              <Skeleton className="h-64 w-full" />
            ) : suppliers ? (
              <AnimatedBarChart
                data={suppliers.slice(0, 5).map((s) => ({ name: s.name.split(' ')[0], value: s.spend_usd }))}
                valuePrefix="$"
                height={260}
              />
            ) : null}
          </Card>

          {/* Spend by Tier Donut Chart */}
          <Card className="lg:col-span-5">
            <CardHeader
              title="Spend Distribution by Tier"
              subtitle="Strategic concentration vs tactical vendor volume"
            />
            {tierLoading ? (
              <Skeleton className="h-64 w-full" />
            ) : spendByTier ? (
              <AnimatedPieChart
                data={spendByTier.map((t) => ({ name: t.tier, value: t.spend }))}
                height={260}
              />
            ) : null}
          </Card>
        </div>
      )}

      {/* ─── CRITICAL REORDER ALERTS (VISIBLE TO ALL ROLES) ─── */}
      <Card>
        <CardHeader
          title="Warehouse Reorder Alerts"
          subtitle="Physical inventory SKUs at or approaching threshold buffer stock"
          action={
            <Link to="/inventory" className="text-xs font-medium text-indigo-600 hover:text-indigo-800 flex items-center gap-1">
              Full Inventory Table <ArrowRight className="w-3 h-3" />
            </Link>
          }
        />

        {invLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : lowStockItems.length === 0 ? (
          <div className="text-center py-6 text-xs text-zinc-500">
            All warehouse SKUs are currently operating above their configured reorder safety points.
          </div>
        ) : (
          <div className="divide-y divide-zinc-100">
            {lowStockItems.slice(0, 4).map((item) => (
              <div key={item.id} className="py-2.5 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
                  <div>
                    <span className="font-semibold text-zinc-900">{item.item_name}</span>
                    <span className="text-zinc-400 ml-2 font-mono">[{item.warehouse_location}]</span>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className="font-mono text-zinc-600">
                    Stock: <strong className="text-rose-600 font-bold">{item.stock_level}</strong> / ROP: {item.reorder_point}
                  </span>
                  <Badge variant="rose" size="sm">
                    {item.status}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};
