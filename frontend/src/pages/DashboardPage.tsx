/**
 * ═══════════════════════════════════════════════════════════════════
 * FILE: frontend/src/pages/DashboardPage.tsx
 * ═══════════════════════════════════════════════════════════════════
 * PURPOSE: Role-Aware Executive Dashboard & Operational Command Center
 * WHY: Displays live API KPIs, 6 charts, top/high-risk suppliers, recent
 *      orders & audit activities, critical inventory alerts, and grounded insights.
 * ═══════════════════════════════════════════════════════════════════
 */

import React, { lazy, Suspense, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Package,
  Sparkles,
  Bot,
  Truck,
  ShoppingCart,
  DollarSign,
  Clock,
  ShieldAlert,
  CheckCircle2,
  Activity,
  Calendar,
  Download,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import { useAuthStore } from '@/store/authStore';
import { dashboardApi, reportsApi } from '@/services/api';
import { Card, CardHeader } from '@/design-system/components/Card';
import { Button } from '@/design-system/components/Button';
import { Badge } from '@/design-system/components/Badge';
import { Skeleton } from '@/design-system/components/Skeleton';
import { CountUp } from '@/design-system/motion/CountUp';
import { StaggerGroup, StaggerItem } from '@/design-system/motion/Stagger';
import { AnimatedBarChart } from '@/design-system/charts/AnimatedBarChart';
import { AnimatedPieChart } from '@/design-system/charts/AnimatedPieChart';
import { AnimatedLineChart } from '@/design-system/charts/AnimatedLineChart';
import { formatCurrency } from '@/lib/utils';
import { toast } from 'sonner';

const SupplyChainGlobe = lazy(() =>
  import('@/components/three/SupplyChainGlobe').then((module) => ({ default: module.SupplyChainGlobe })),
);

export const DashboardPage: React.FC = () => {
  const { user } = useAuthStore();
  const isWorker = user?.role === 'WORKER';
  const [dateRange, setDateRange] = useState<'30d' | '90d' | '6m' | '1y' | 'ytd' | 'all'>('1y');

  const { data, isLoading, error, dataUpdatedAt } = useQuery({
    queryKey: ['dashboard-summary', user?.role, dateRange],
    queryFn: () => dashboardApi.getSummary(dateRange),
  });

  if (error) {
    return (
      <Card className="p-8 text-center">
        <AlertTriangle className="w-8 h-8 text-rose-500 mx-auto mb-2" />
        <p className="text-sm font-semibold text-zinc-900">Unable to load dashboard telemetry</p>
        <p className="text-xs text-zinc-500 mt-1">{(error as Error).message}</p>
      </Card>
    );
  }

  const kpis = data?.kpis || {};
  const charts = data?.charts || {};

  return (
    <div className="space-y-6">
      {/* Header & Date Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="page-heading text-2xl sm:text-[28px] font-semibold">
            Procurement Overview
          </h1>
          <p className="text-sm text-zinc-500 mt-1">
            {isWorker
              ? 'Warehouse Operations & Stock Control • Authorized for Stock & Inbound Logistics'
              : 'Your intelligent view of supplier performance, purchasing activity, and operational risk.'}
          </p>
          <p className="text-[11px] text-zinc-400 mt-2">Welcome back, {user?.full_name.split(' ')[0]} · Data refreshed {dataUpdatedAt ? new Date(dataUpdatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'when available'}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isWorker && (
            <div className="inline-flex items-center gap-1.5 bg-white border border-zinc-200 rounded-lg px-2.5 py-1">
              <Calendar className="w-3.5 h-3.5 text-zinc-400" />
              <select
                value={dateRange}
                onChange={(e) => setDateRange(e.target.value as any)}
                aria-label="Dashboard date range"
                className="text-xs text-zinc-700 bg-transparent focus:outline-none"
              >
                <option value="30d">Last 30 Days</option>
                <option value="90d">Last 90 Days</option>
                <option value="6m">Last 6 Months</option>
                <option value="1y">Last 12 Months</option>
                <option value="ytd">Year to Date</option>
                <option value="all">All Time</option>
              </select>
            </div>
          )}
          <Link to="/copilot">
            <Button variant="outline" size="sm" icon={<Bot className="w-3.5 h-3.5 text-indigo-600" />}>
              AI Copilot
            </Button>
          </Link>
          <Link to="/inventory">
            <Button variant="primary" size="sm" icon={<Package className="w-3.5 h-3.5" />}>
              Inventory
            </Button>
          </Link>
          {!isWorker && <Button variant="outline" size="sm" icon={<Download className="w-3.5 h-3.5" />} onClick={async () => { try { await reportsApi.exportReport('csv'); toast.success('Procurement report downloaded'); } catch (err: any) { toast.error('Report export failed', { description: err.message }); } }}>Export report</Button>}
        </div>
      </div>

      {/* WORKER OPERATIONAL VIEW */}
      {isWorker ? (
        <>
          <StaggerGroup className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {isLoading ? (
              Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)
            ) : (
              [
                { label: 'Tracked Materials', value: kpis.total_materials ?? 0, icon: <Package className="w-4 h-4" /> },
                { label: 'Low-Stock Materials', value: kpis.low_stock_materials ?? 0, icon: <AlertTriangle className="w-4 h-4" />, alert: (kpis.low_stock_materials ?? 0) > 0 },
                { label: 'Total Physical Units', value: kpis.total_stock_units ?? 0, icon: <Truck className="w-4 h-4" /> },
                { label: 'Active Inbound Orders', value: kpis.active_inbound_shipments ?? 0, icon: <ShoppingCart className="w-4 h-4" /> },
              ].map((card) => (
                <StaggerItem key={card.label}>
                  <Card hoverEffect>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-medium text-zinc-500">{card.label}</span>
                      <span className={`p-2 rounded-lg ${card.alert ? 'bg-rose-50 text-rose-600' : 'bg-indigo-50 text-indigo-600'}`}>
                        {card.icon}
                      </span>
                    </div>
                    <div className="text-2xl font-bold text-zinc-900">
                      <CountUp value={card.value} />
                    </div>
                  </Card>
                </StaggerItem>
              ))
            )}
          </StaggerGroup>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader
                title="Critical Inventory Alerts"
                subtitle="Materials requiring immediate replenishment"
                action={<Link to="/inventory" className="text-xs text-indigo-600 font-medium flex items-center gap-1">Manage <ArrowRight className="w-3 h-3" /></Link>}
              />
              {isLoading ? <Skeleton className="h-48 w-full" /> : (
                <div className="divide-y divide-zinc-100">
                  {(data?.critical_inventory_alerts || []).map((item: any) => (
                    <div key={item.id} className="py-2.5 flex items-center justify-between text-xs">
                      <div>
                        <p className="font-semibold text-zinc-900">{item.item_name}</p>
                        <p className="text-[11px] font-mono text-zinc-400">{item.warehouse_location}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-zinc-700">{item.stock_level} / {item.reorder_point}</span>
                        <Badge variant="rose" size="sm">{item.status}</Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card>
              <CardHeader title="Recent Stock Movements" subtitle="Latest warehouse stock-in and stock-out logs" />
              {isLoading ? <Skeleton className="h-48 w-full" /> : (
                <div className="divide-y divide-zinc-100">
                  {(data?.recent_movements || []).map((m: any) => (
                    <div key={m.id} className="py-2.5 flex items-center justify-between text-xs">
                      <div>
                        <p className="font-medium text-zinc-900">{m.item_name}</p>
                        <p className="text-[11px] text-zinc-500">{m.reason || m.reference}</p>
                      </div>
                      <Badge variant={m.movement_type === 'IN' ? 'emerald' : m.movement_type === 'OUT' ? 'rose' : 'indigo'} size="sm">
                        {m.movement_type} ({m.quantity_change >= 0 ? `+${m.quantity_change}` : m.quantity_change})
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </>
      ) : (
        /* EXECUTIVE / ANALYST / MANAGER DASHBOARD */
        <>
          {/* 3D Global Supply Chain Hero */}
          <Card className="surface-card relative overflow-hidden border-indigo-100/80 bg-gradient-to-r from-white via-indigo-50/20 to-white p-0">
            <div className="grid grid-cols-1 lg:grid-cols-12 items-center">
              <div className="p-6 lg:col-span-7 space-y-3">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200/60 text-xs font-medium">
                  <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                  <span>PROCUREMENT INTELLIGENCE · CONNECTED DATA</span>
                </div>
                <h2 className="text-lg font-bold text-zinc-900 tracking-tight">
                  Intelligent procurement operations
                </h2>
                <p className="text-xs text-zinc-600 leading-relaxed max-w-xl">
                  Supplier performance, purchasing activity, operational risk, and inventory signals in one clear view.
                </p>
                <div className="flex flex-wrap items-center gap-4 pt-1 text-xs font-mono text-zinc-500">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    {kpis.active_suppliers ?? 0} Active Suppliers
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-indigo-500" />
                    {kpis.on_time_delivery_rate ?? 0}% On-Time SLA
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-rose-500" />
                    {kpis.predicted_delayed_orders ?? 0} Predicted Delayed POs
                  </span>
                </div>
              </div>
              <div className="lg:col-span-5 h-56 lg:h-64 w-full flex items-center justify-center">
                <Suspense fallback={<div className="h-full w-full animate-pulse rounded-xl bg-indigo-50/70" />}>
                  <SupplyChainGlobe />
                </Suspense>
              </div>
            </div>
          </Card>

          {/* Executive KPIs are sourced from the dashboard API. */}
          <StaggerGroup className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3.5">
            {isLoading ? (
              Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)
            ) : (
              [
                { label: 'Total Suppliers', value: kpis.total_suppliers ?? 0, icon: <Truck className="w-4 h-4" />, tone: 'indigo' },
                { label: 'Active Purchase Orders', value: kpis.pending_orders ?? 0, icon: <ShoppingCart className="w-4 h-4" />, tone: 'indigo' },
                { label: 'Procurement Spend', value: kpis.ytd_spend ?? 0, prefix: '$', icon: <DollarSign className="w-4 h-4" />, tone: 'indigo' },
                { label: 'On-Time Delivery', value: kpis.on_time_delivery_rate ?? 0, suffix: '%', decimals: 1, icon: <Clock className="w-4 h-4" />, tone: 'emerald' },
                { label: 'High-Risk Suppliers', value: kpis.high_risk_suppliers ?? 0, icon: <ShieldAlert className="w-4 h-4" />, tone: 'rose' },
                { label: 'Inventory Alerts', value: kpis.low_stock_materials ?? 0, icon: <Package className="w-4 h-4" />, tone: 'amber' },
              ].map((kpi) => (
                <StaggerItem key={kpi.label}>
                  <Card hoverEffect className="kpi-card surface-card p-4 sm:p-5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-zinc-500 truncate">{kpi.label}</span>
                      <span className={`p-1.5 rounded-lg ${
                        kpi.tone === 'rose' ? 'bg-rose-50 text-rose-600' :
                        kpi.tone === 'emerald' ? 'bg-emerald-50 text-emerald-600' :
                        kpi.tone === 'amber' ? 'bg-amber-50 text-amber-600' :
                        'bg-indigo-50 text-indigo-600'
                      }`}>
                        {kpi.icon}
                      </span>
                    </div>
                    <div className="text-xl font-bold tracking-tight text-zinc-900 mt-2 font-mono">
                      <CountUp value={kpi.value} prefix={kpi.prefix} suffix={kpi.suffix} decimals={kpi.decimals ?? 0} />
                    </div>
                  </Card>
                </StaggerItem>
              ))
            )}
          </StaggerGroup>

          {/* Row 1 of Charts: Monthly Spending + PO Status Distribution */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <Card className="lg:col-span-7">
              <CardHeader title="Monthly Procurement Spending (USD)" subtitle="Committed order spend across selected period" />
              {isLoading ? <Skeleton className="h-64 w-full" /> : charts.monthly_spend?.length ? (
                <AnimatedLineChart data={charts.monthly_spend} dataKey="spend" nameKey="date" valuePrefix="$" height={260} />
              ) : <div className="h-64 flex items-center justify-center text-xs text-zinc-500">No spending records in range.</div>}
            </Card>

            <Card className="lg:col-span-5">
              <CardHeader title="Purchase Order Status Distribution" subtitle="Breakdown across workflow lifecycle states" />
              {isLoading ? <Skeleton className="h-64 w-full" /> : charts.order_status_distribution?.length ? (
                <AnimatedPieChart data={charts.order_status_distribution} height={260} />
              ) : <div className="h-64 flex items-center justify-center text-xs text-zinc-500">No orders available.</div>}
            </Card>
          </div>

          {/* Row 2 of Charts: Spend by Commodity + Supplier Risk Distribution */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <Card className="lg:col-span-7">
              <CardHeader title="Procurement Spend by Commodity (USD)" subtitle="Top commodities by cumulative purchase value" />
              {isLoading ? <Skeleton className="h-64 w-full" /> : charts.spend_by_commodity?.length ? (
                <AnimatedBarChart data={charts.spend_by_commodity} valuePrefix="$" height={260} />
              ) : <div className="h-64 flex items-center justify-center text-xs text-zinc-500">No commodity data.</div>}
            </Card>

            <Card className="lg:col-span-5">
              <CardHeader title="Supplier Risk Distribution" subtitle="Vendor tier segmentation across Low, Medium, and High risk" />
              {isLoading ? <Skeleton className="h-64 w-full" /> : charts.supplier_risk_distribution?.length ? (
                <AnimatedPieChart data={charts.supplier_risk_distribution} height={260} />
              ) : <div className="h-64 flex items-center justify-center text-xs text-zinc-500">No risk records.</div>}
            </Card>
          </div>

          {/* Row 3 of Charts: Supplier Performance Comparison + On-Time vs Delayed */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <Card className="lg:col-span-6">
              <CardHeader title="Supplier Performance Comparison" subtitle="Composite score (%) across top vendors" />
              {isLoading ? <Skeleton className="h-64 w-full" /> : charts.supplier_performance_comparison?.length ? (
                <div style={{ width: '100%', height: 260 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={charts.supplier_performance_comparison} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F4F4F5" />
                      <XAxis dataKey="name" tick={{ fill: '#71717A', fontSize: 10 }} tickLine={false} />
                      <YAxis domain={[60, 100]} tick={{ fill: '#71717A', fontSize: 11 }} tickLine={false} axisLine={false} />
                      <Tooltip />
                      <Legend wrapperStyle={{ fontSize: '11px' }} />
                      <Bar dataKey="quality" name="Quality %" fill="#4F46E5" radius={[3, 3, 0, 0]} />
                      <Bar dataKey="delivery" name="Delivery %" fill="#059669" radius={[3, 3, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : null}
            </Card>

            <Card className="lg:col-span-6">
              <CardHeader title="On-Time vs Delayed Deliveries" subtitle="Monthly shipment fulfillment outcome comparison" />
              {isLoading ? <Skeleton className="h-64 w-full" /> : charts.ontime_vs_delayed?.length ? (
                <div style={{ width: '100%', height: 260 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={charts.ontime_vs_delayed} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F4F4F5" />
                      <XAxis dataKey="month" tick={{ fill: '#71717A', fontSize: 10 }} tickLine={false} />
                      <YAxis tick={{ fill: '#71717A', fontSize: 11 }} tickLine={false} axisLine={false} />
                      <Tooltip />
                      <Legend wrapperStyle={{ fontSize: '11px' }} />
                      <Bar dataKey="on_time" name="On-Time Orders" fill="#059669" radius={[3, 3, 0, 0]} />
                      <Bar dataKey="delayed" name="Delayed Orders" fill="#E11D48" radius={[3, 3, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : <div className="h-64 flex items-center justify-center text-xs text-zinc-500">No completed delivery history in window.</div>}
            </Card>
          </div>

          {/* Operational Tables & Insights */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Top Performing Suppliers */}
            <Card className="lg:col-span-6">
              <CardHeader
                title="Top-Performing Suppliers"
                subtitle="Ranked by transparent weighted composite score"
                action={<Link to="/suppliers" className="text-xs text-indigo-600 font-medium flex items-center gap-1">Directory <ArrowRight className="w-3 h-3" /></Link>}
              />
              <div className="divide-y divide-zinc-100">
                {(data?.top_performing_suppliers || []).map((s: any) => (
                  <Link key={s.supplier_id} to={`/suppliers/${s.supplier_id}`} className="py-2.5 flex items-center justify-between text-xs hover:bg-zinc-50 px-1 rounded">
                    <div>
                      <p className="font-semibold text-zinc-900">{s.name}</p>
                      <p className="text-[11px] text-zinc-500">{s.commodity} · {s.country_code}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-indigo-700">{s.composite_score}/100</span>
                      <Badge variant="emerald" size="sm">{s.grade}</Badge>
                    </div>
                  </Link>
                ))}
              </div>
            </Card>

            {/* Highest-Risk Suppliers */}
            <Card className="lg:col-span-6">
              <CardHeader
                title="Highest-Risk Suppliers"
                subtitle="Vendors requiring mitigation or dual-sourcing"
                action={<Link to="/risk" className="text-xs text-indigo-600 font-medium flex items-center gap-1">Risk Hub <ArrowRight className="w-3 h-3" /></Link>}
              />
              <div className="divide-y divide-zinc-100">
                {(data?.highest_risk_suppliers || []).map((s: any) => (
                  <Link key={s.supplier_id} to={`/suppliers/${s.supplier_id}`} className="py-2.5 flex items-center justify-between text-xs hover:bg-zinc-50 px-1 rounded">
                    <div>
                      <p className="font-semibold text-zinc-900">{s.name}</p>
                      <p className="text-[11px] text-zinc-500">Delivery SLA: {s.delivery_score}% · {s.country_code}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-rose-600">{s.overall_risk_score}</span>
                      <Badge variant="rose" size="sm">{s.risk_level}</Badge>
                    </div>
                  </Link>
                ))}
              </div>
            </Card>

            {/* Recent Purchase Orders */}
            <Card className="lg:col-span-6">
              <CardHeader
                title="Recent Purchase Orders"
                subtitle="Latest procurement transactions"
                action={<Link to="/orders" className="text-xs text-indigo-600 font-medium flex items-center gap-1">All Orders <ArrowRight className="w-3 h-3" /></Link>}
              />
              <div className="divide-y divide-zinc-100">
                {(data?.recent_orders || []).map((o: any) => (
                  <div key={o.id} className="py-2.5 flex items-center justify-between text-xs">
                    <div className="min-w-0 pr-2">
                      <p className="font-semibold text-zinc-900 truncate">{o.po_number} · {o.item_name}</p>
                      <p className="text-[11px] text-zinc-500 truncate">{o.supplier_name}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono font-semibold text-zinc-900">{formatCurrency(o.total_usd)}</p>
                      <Badge variant={o.status === 'Delivered' ? 'emerald' : o.status === 'Delayed' ? 'rose' : 'indigo'} size="sm">{o.status}</Badge>
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            {/* Critical Inventory Alerts */}
            <Card className="lg:col-span-6">
              <CardHeader
                title="Critical Inventory Alerts"
                subtitle="Materials below reorder point"
                action={<Link to="/inventory" className="text-xs text-indigo-600 font-medium flex items-center gap-1">Inventory <ArrowRight className="w-3 h-3" /></Link>}
              />
              <div className="divide-y divide-zinc-100">
                {(data?.critical_inventory_alerts || []).map((item: any) => (
                  <div key={item.id} className="py-2.5 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <AlertTriangle className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                      <div className="min-w-0">
                        <p className="font-semibold text-zinc-900 truncate">{item.item_name}</p>
                        <p className="text-[11px] font-mono text-zinc-400">{item.warehouse_location}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono text-zinc-700">{item.stock_level} / {item.reorder_point}</span>
                      <Badge variant="rose" size="sm">{item.status}</Badge>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          {/* AI Business Insights & Recent Activities */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <Card className="lg:col-span-7 border-indigo-100 bg-indigo-50/20">
              <CardHeader title="AI-Generated Business Insights" subtitle="Data-grounded observations synthesized from live backend metrics" />
              <ul className="space-y-2.5">
                {(data?.ai_insights || []).map((insight: string, idx: number) => (
                  <li key={idx} className="flex items-start gap-2.5 text-xs text-zinc-700 bg-white p-3 rounded-xl border border-zinc-200/70">
                    <Sparkles className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                    <span>{insight}</span>
                  </li>
                ))}
              </ul>
            </Card>

            <Card className="lg:col-span-5">
              <CardHeader title="Recent Procurement Activities" subtitle="Latest system & governance audit events" />
              <div className="divide-y divide-zinc-100">
                {(data?.recent_activities || []).map((act: any) => (
                  <div key={act.id} className="py-2.5 flex items-start gap-2.5 text-xs">
                    <Activity className="w-3.5 h-3.5 text-indigo-500 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="font-medium text-zinc-900 truncate">{act.action}</p>
                      <p className="text-[11px] text-zinc-500 truncate">{act.details}</p>
                      <p className="text-[10px] font-mono text-zinc-400">{act.user_email} · {(act.created_at || '').slice(0, 16).replace('T', ' ')}</p>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </>
      )}
    </div>
  );
};
