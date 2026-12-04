/**
 * ═══════════════════════════════════════════════════════════════════
 * FILE: frontend/src/pages/SupplierDetailPage.tsx
 * ═══════════════════════════════════════════════════════════════════
 * PURPOSE: Dedicated Supplier Detail & Performance Analytics Page
 * ═══════════════════════════════════════════════════════════════════
 */

import React from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  Mail,
  Globe,
  Clock,
  ShieldAlert,
  Sparkles,
  Award,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import { suppliersApi } from '@/services/api';
import { Card, CardHeader } from '@/design-system/components/Card';
import { Badge } from '@/design-system/components/Badge';
import { Button } from '@/design-system/components/Button';
import { Skeleton } from '@/design-system/components/Skeleton';
import { AnimatedLineChart } from '@/design-system/charts/AnimatedLineChart';
import {
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableHeaderCell,
  TableCell,
} from '@/design-system/components/Table';
import { formatCurrency } from '@/lib/utils';

export const SupplierDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const supplierId = Number(id);

  const { data, isLoading, error } = useQuery({
    queryKey: ['supplier-details', supplierId],
    queryFn: () => suppliersApi.getDetails(supplierId),
    enabled: !Number.isNaN(supplierId),
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  if (error || !data?.supplier) {
    return (
      <Card className="p-8 text-center">
        <p className="text-sm font-semibold text-rose-600">Supplier not found</p>
        <Link to="/suppliers" className="inline-block mt-3">
          <Button variant="outline" size="sm" icon={<ArrowLeft className="w-3.5 h-3.5" />}>
            Back to Suppliers
          </Button>
        </Link>
      </Card>
    );
  }

  const s = data.supplier;
  const scorecard = data.performance_scorecard;
  const riskPred = data.risk_prediction;
  const latestRisk = data.latest_risk_assessment;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link to="/suppliers">
            <Button variant="outline" size="sm" icon={<ArrowLeft className="w-3.5 h-3.5" />}>
              Directory
            </Button>
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-zinc-900">{s.name}</h1>
              <Badge variant={s.status === 'Active' ? 'emerald' : 'zinc'} size="sm">{s.status}</Badge>
              <Badge variant={s.risk_level === 'Low' ? 'emerald' : s.risk_level === 'Medium' ? 'amber' : 'rose'} size="sm">
                {s.risk_level} Risk
              </Badge>
            </div>
            <p className="text-xs text-zinc-500 mt-0.5 font-mono">
              {s.supplier_code} · {s.tier} · {s.industry} ({s.commodity})
            </p>
          </div>
        </div>

        {scorecard && (
          <div className="px-4 py-2 rounded-xl bg-indigo-50 border border-indigo-200/70 flex items-center gap-3">
            <Award className="w-5 h-5 text-indigo-600" />
            <div>
              <p className="text-[10px] uppercase font-mono text-indigo-600">AI Composite Score</p>
              <p className="text-lg font-bold font-mono text-indigo-900">
                {scorecard.composite_score}/100 ({scorecard.grade})
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Profile & Component Scores */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-5 space-y-3">
          <CardHeader title="Supplier Profile &amp; Contact" />
          <div className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between py-1.5 border-b border-zinc-100">
              <span className="text-zinc-500 flex items-center gap-1.5"><Globe className="w-3.5 h-3.5" /> Country</span>
              <span className="font-medium text-zinc-900">{s.country_name || s.country_code} [{s.country_code}]</span>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-zinc-100">
              <span className="text-zinc-500 flex items-center gap-1.5"><Mail className="w-3.5 h-3.5" /> Contact Email</span>
              <span className="font-mono text-zinc-900">{s.contact_email || 'N/A'}</span>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-zinc-100">
              <span className="text-zinc-500 flex items-center gap-1.5"><Clock className="w-3.5 h-3.5" /> Avg Lead Time</span>
              <span className="font-mono text-zinc-900">{s.lead_time_days} days</span>
            </div>
            <div className="flex items-center justify-between py-1.5 border-b border-zinc-100">
              <span className="text-zinc-500">Total Committed Spend</span>
              <span className="font-mono font-bold text-zinc-900">{formatCurrency(s.spend_usd)}</span>
            </div>
            <div className="flex items-center justify-between py-1.5">
              <span className="text-zinc-500">Total Purchase Orders</span>
              <span className="font-mono text-zinc-900">{data.total_order_count} orders</span>
            </div>
          </div>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader title="Performance Component Breakdown" subtitle="Normalized 0-100 scores across quality, delivery, cost, lead time &amp; reliability" />
          {scorecard ? (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-2">
              {[
                { label: 'Quality', val: scorecard.components.quality_score },
                { label: 'Delivery', val: scorecard.components.delivery_score },
                { label: 'Cost Comp.', val: scorecard.components.cost_competitiveness },
                { label: 'Lead Time', val: scorecard.components.lead_time_score },
                { label: 'Reliability', val: scorecard.components.reliability_score },
              ].map((c) => (
                <div key={c.label} className="p-3 rounded-xl bg-zinc-50 border border-zinc-200/80 text-center">
                  <p className="text-[10px] font-mono uppercase text-zinc-500">{c.label}</p>
                  <p className="text-xl font-bold font-mono text-indigo-700 mt-1">{c.val}</p>
                </div>
              ))}
            </div>
          ) : null}

          {riskPred && (
            <div className="mt-4 p-3.5 rounded-xl bg-zinc-50 border border-zinc-200/80 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-900 flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4 text-amber-600" />
                  ML Risk Explanation ({riskPred.predicted_risk_level} Risk)
                </span>
                {latestRisk && (
                  <span className="text-xs font-mono text-zinc-600">Composite Risk Index: {latestRisk.overall_risk_score}/100</span>
                )}
              </div>
              <ul className="list-disc pl-4 text-xs text-zinc-600 space-y-0.5">
                {riskPred.reasons.map((r: string, i: number) => <li key={i}>{r}</li>)}
              </ul>
              <p className="text-[11px] text-indigo-700 font-medium flex items-center gap-1 pt-1">
                <Sparkles className="w-3.5 h-3.5" /> Recommendation: {riskPred.recommendation}
              </p>
            </div>
          )}
        </Card>
      </div>

      {/* Historical Performance & Spending Trends */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader title="Historical Quality &amp; Delivery Trends" subtitle="12-month vendor SLA trajectory" />
          {data.performance_history?.length ? (
            <div style={{ width: '100%', height: 250 }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.performance_history} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F4F4F5" />
                  <XAxis dataKey="month" tick={{ fill: '#71717A', fontSize: 10 }} />
                  <YAxis domain={[50, 100]} tick={{ fill: '#71717A', fontSize: 11 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Line type="monotone" dataKey="quality_score" name="Quality %" stroke="#4F46E5" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="delivery_score" name="Delivery %" stroke="#059669" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : <div className="py-12 text-center text-xs text-zinc-500">No historical performance snapshots.</div>}
        </Card>

        <Card>
          <CardHeader title="Monthly Procurement Spend Trend (USD)" subtitle="Committed order value over time" />
          {data.spending_trends?.length ? (
            <AnimatedLineChart data={data.spending_trends} dataKey="spend" nameKey="month" valuePrefix="$" height={250} />
          ) : <div className="py-12 text-center text-xs text-zinc-500">No order spend history.</div>}
        </Card>
      </div>

      {/* Purchase Order History */}
      <Card>
        <CardHeader title="Recent Purchase Order History" subtitle={`Showing latest ${data.purchase_orders?.length || 0} of ${data.total_order_count} orders`} />
        {data.purchase_orders?.length ? (
          <Table>
            <TableHead>
              <tr>
                <TableHeaderCell>PO Number</TableHeaderCell>
                <TableHeaderCell>Item</TableHeaderCell>
                <TableHeaderCell>Commodity</TableHeaderCell>
                <TableHeaderCell>Quantity</TableHeaderCell>
                <TableHeaderCell>Total USD</TableHeaderCell>
                <TableHeaderCell>Status</TableHeaderCell>
                <TableHeaderCell>Order Date</TableHeaderCell>
              </tr>
            </TableHead>
            <TableBody>
              {data.purchase_orders.map((po: any) => (
                <TableRow key={po.id}>
                  <TableCell><span className="font-mono font-semibold text-indigo-700">{po.po_number}</span></TableCell>
                  <TableCell>{po.item_name}</TableCell>
                  <TableCell>{po.commodity}</TableCell>
                  <TableCell><span className="font-mono">{po.quantity}</span></TableCell>
                  <TableCell><span className="font-mono font-semibold">{formatCurrency(po.total_usd)}</span></TableCell>
                  <TableCell><Badge variant={po.status === 'Delivered' ? 'emerald' : po.status === 'Delayed' ? 'rose' : 'indigo'} size="sm">{po.status}</Badge></TableCell>
                  <TableCell><span className="font-mono text-xs text-zinc-500">{(po.order_date || '').slice(0, 10)}</span></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : <p className="py-8 text-center text-xs text-zinc-500">No purchase orders recorded.</p>}
      </Card>
    </div>
  );
};
