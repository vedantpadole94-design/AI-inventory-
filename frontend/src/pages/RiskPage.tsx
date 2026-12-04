/**
 * ═══════════════════════════════════════════════════════════════════
 * FILE: frontend/src/pages/RiskPage.tsx
 * ═══════════════════════════════════════════════════════════════════
 * PURPOSE: Risk Intelligence Hub with ML Risk Classifier, Trends & Reasons
 * ═══════════════════════════════════════════════════════════════════
 */

import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ShieldAlert,
  AlertTriangle,
  ShieldCheck,
  Search,
  Sparkles,
  Info,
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
import { riskApi } from '@/services/api';
import { Card, CardHeader } from '@/design-system/components/Card';
import { Badge } from '@/design-system/components/Badge';
import { Input } from '@/design-system/components/Input';
import { Modal } from '@/design-system/components/Modal';
import { Skeleton } from '@/design-system/components/Skeleton';
import { AnimatedPieChart } from '@/design-system/charts/AnimatedPieChart';
import {
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableHeaderCell,
  TableCell,
} from '@/design-system/components/Table';

export const RiskPage: React.FC = () => {
  const [search, setSearch] = useState('');
  const [tierFilter, setTierFilter] = useState('');
  const [selectedSupplier, setSelectedSupplier] = useState<any | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ['risk-overview'],
    queryFn: () => riskApi.getOverview(),
  });

  if (error) {
    return <Card className="p-8 text-center text-xs text-rose-600">{(error as Error).message}</Card>;
  }

  const summary = data?.summary || {};
  const mlMetrics = data?.ml_model?.metrics;
  const leaderboard = (data?.leaderboard || []).filter((r: any) => {
    const matchesSearch = !search || r.supplier_name.toLowerCase().includes(search.toLowerCase()) || r.commodity.toLowerCase().includes(search.toLowerCase());
    const matchesTier = !tierFilter || r.risk_tier === tierFilter;
    return matchesSearch && matchesTier;
  });

  const badgeVariant = (tier: string): 'rose' | 'amber' | 'emerald' =>
    tier === 'High' ? 'rose' : tier === 'Medium' ? 'amber' : 'emerald';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-zinc-900">Risk Intelligence</h1>
        <p className="text-xs text-zinc-500 mt-0.5">
          Explainable multi-dimensional procurement risk scoring, historical trends, and Random Forest classifier evaluation
        </p>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        {isLoading ? (
          Array.from({ length: 7 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)
        ) : (
          [
            { label: 'Overall Risk Index', value: `${summary.overall_procurement_risk ?? 0}/100`, tone: 'indigo' },
            { label: 'High-Risk Suppliers', value: summary.high_risk_suppliers ?? 0, tone: 'rose' },
            { label: 'Medium-Risk Suppliers', value: summary.medium_risk_suppliers ?? 0, tone: 'amber' },
            { label: 'Low-Risk Suppliers', value: summary.low_risk_suppliers ?? 0, tone: 'emerald' },
            { label: 'Delayed-Order Risk', value: summary.delayed_order_risk_count ?? 0, tone: 'rose' },
            { label: 'Quality Risk Vendors', value: summary.quality_risk_suppliers ?? 0, tone: 'amber' },
            { label: 'Financial Risk Vendors', value: summary.financial_risk_suppliers ?? 0, tone: 'amber' },
          ].map((k) => (
            <Card key={k.label} className="p-3.5">
              <p className="text-[11px] text-zinc-500 truncate">{k.label}</p>
              <p className={`text-xl font-bold font-mono mt-1.5 ${
                k.tone === 'rose' ? 'text-rose-600' :
                k.tone === 'amber' ? 'text-amber-600' :
                k.tone === 'emerald' ? 'text-emerald-600' : 'text-indigo-700'
              }`}>
                {k.value}
              </p>
            </Card>
          ))
        )}
      </div>

      {/* Charts: Risk Distribution + Historical Risk Trends */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-5">
          <CardHeader title="Supplier Risk Distribution" subtitle="Portfolio split across Low, Medium, and High risk" />
          {isLoading ? <Skeleton className="h-64 w-full" /> : (
            <AnimatedPieChart data={data?.risk_distribution || []} height={250} />
          )}
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader title="Historical Risk Trends" subtitle="6-month average financial, operational &amp; geopolitical risk scores" />
          {isLoading ? <Skeleton className="h-64 w-full" /> : data?.historical_trends?.length ? (
            <div style={{ width: '100%', height: 250 }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.historical_trends} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F4F4F5" />
                  <XAxis dataKey="month" tick={{ fill: '#71717A', fontSize: 11 }} />
                  <YAxis tick={{ fill: '#71717A', fontSize: 11 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Line type="monotone" dataKey="overall_risk" name="Composite" stroke="#4F46E5" strokeWidth={2.5} />
                  <Line type="monotone" dataKey="operational_risk" name="Operational" stroke="#E11D48" strokeWidth={1.8} />
                  <Line type="monotone" dataKey="financial_risk" name="Financial" stroke="#D97706" strokeWidth={1.8} />
                  <Line type="monotone" dataKey="geopolitical_risk" name="Geopolitical" stroke="#059669" strokeWidth={1.8} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : null}
        </Card>
      </div>

      {/* ML Risk Model Evaluation Metrics */}
      {mlMetrics && (
        <Card className="border-indigo-100 bg-indigo-50/20">
          <CardHeader
            title="ML Supplier Risk Classifier Evaluation"
            subtitle={mlMetrics.model_name}
          />
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mb-4">
            <div className="p-3 bg-white rounded-xl border border-zinc-200">
              <p className="text-[10px] font-mono text-zinc-400">ACCURACY</p>
              <p className="text-lg font-bold font-mono text-zinc-900">{(mlMetrics.accuracy * 100).toFixed(1)}%</p>
            </div>
            <div className="p-3 bg-white rounded-xl border border-zinc-200">
              <p className="text-[10px] font-mono text-zinc-400">PRECISION (WEIGHTED)</p>
              <p className="text-lg font-bold font-mono text-indigo-700">{(mlMetrics.precision_weighted * 100).toFixed(1)}%</p>
            </div>
            <div className="p-3 bg-white rounded-xl border border-zinc-200">
              <p className="text-[10px] font-mono text-zinc-400">RECALL (WEIGHTED)</p>
              <p className="text-lg font-bold font-mono text-emerald-700">{(mlMetrics.recall_weighted * 100).toFixed(1)}%</p>
            </div>
            <div className="p-3 bg-white rounded-xl border border-zinc-200">
              <p className="text-[10px] font-mono text-zinc-400">F1-SCORE (WEIGHTED)</p>
              <p className="text-lg font-bold font-mono text-zinc-900">{(mlMetrics.f1_weighted * 100).toFixed(1)}%</p>
            </div>
            <div className="p-3 bg-white rounded-xl border border-zinc-200">
              <p className="text-[10px] font-mono text-zinc-400">TEST SAMPLES</p>
              <p className="text-lg font-bold font-mono text-zinc-900">{mlMetrics.test_samples} / {mlMetrics.train_samples + mlMetrics.test_samples}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-3 bg-white rounded-xl border border-zinc-200">
              <p className="text-xs font-semibold text-zinc-900 mb-2">Top Predictive Features (Leakage-Free)</p>
              <div className="space-y-1.5">
                {mlMetrics.feature_importances.slice(0, 5).map((f: any) => (
                  <div key={f.feature} className="flex items-center justify-between text-xs">
                    <span className="font-mono text-zinc-600">{f.feature}</span>
                    <span className="font-mono font-semibold text-indigo-700">{(f.importance * 100).toFixed(1)}%</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="p-3 bg-white rounded-xl border border-zinc-200">
              <p className="text-xs font-semibold text-zinc-900 mb-2">Confusion Matrix ({mlMetrics.confusion_matrix.labels.join(' / ')})</p>
              <table className="w-full text-center font-mono text-xs border border-zinc-200">
                <thead>
                  <tr className="bg-zinc-50">
                    <th className="p-1.5 border">Actual \ Pred</th>
                    {mlMetrics.confusion_matrix.labels.map((l: string) => <th key={l} className="p-1.5 border">{l}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {mlMetrics.confusion_matrix.matrix.map((row: number[], i: number) => (
                    <tr key={i}>
                      <td className="p-1.5 border font-semibold bg-zinc-50">{mlMetrics.confusion_matrix.labels[i]}</td>
                      {row.map((val, j) => <td key={j} className="p-1.5 border">{val}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </Card>
      )}

      {/* Supplier Risk Leaderboard */}
      <Card>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-base font-semibold text-zinc-900">Supplier Risk Leaderboard</h3>
            <p className="text-xs text-zinc-500">Every risk classification includes underlying drivers and recommended mitigations</p>
          </div>
          <div className="flex items-center gap-2">
            <Input
              placeholder="Filter supplier..."
              icon={<Search className="w-3.5 h-3.5" />}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              value={tierFilter}
              onChange={(e) => setTierFilter(e.target.value)}
              className="rounded-lg border border-zinc-200 px-3 py-2 text-xs"
            >
              <option value="">All Tiers</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>
        </div>

        {isLoading ? <Skeleton className="h-72 w-full" /> : (
          <Table>
            <TableHead>
              <tr>
                <TableHeaderCell>Supplier</TableHeaderCell>
                <TableHeaderCell>Composite Score</TableHeaderCell>
                <TableHeaderCell>Fin / Op / Geo</TableHeaderCell>
                <TableHeaderCell>ML Risk (Conf.)</TableHeaderCell>
                <TableHeaderCell>Primary Risk Explanation</TableHeaderCell>
                <TableHeaderCell className="text-right">Details</TableHeaderCell>
              </tr>
            </TableHead>
            <TableBody>
              {leaderboard.slice(0, 25).map((r: any) => (
                <TableRow key={r.supplier_id}>
                  <TableCell>
                    <Link to={`/suppliers/${r.supplier_id}`} className="font-semibold text-zinc-900 hover:text-indigo-600">
                      {r.supplier_name}
                    </Link>
                    <div className="text-[11px] text-zinc-400">{r.country_code} · {r.commodity}</div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-zinc-900">{r.overall_risk_score}</span>
                      <Badge variant={badgeVariant(r.risk_tier)} size="sm">{r.risk_tier}</Badge>
                    </div>
                  </TableCell>
                  <TableCell>
                    <span className="font-mono text-xs text-zinc-600">
                      {r.financial_risk} / {r.operational_risk} / {r.geopolitical_risk}
                    </span>
                  </TableCell>
                  <TableCell>
                    <Badge variant={badgeVariant(r.predicted_risk_level)} size="sm">
                      {r.predicted_risk_level}{r.prediction_confidence ? ` (${Math.round(r.prediction_confidence * 100)}%)` : ''}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <span className="text-xs text-zinc-600 line-clamp-2">{r.risk_reasons?.[0]}</span>
                  </TableCell>
                  <TableCell className="text-right">
                    <button
                      type="button"
                      onClick={() => setSelectedSupplier(r)}
                      className="inline-flex items-center gap-1 text-xs text-indigo-600 hover:text-indigo-800 font-medium"
                    >
                      <Info className="w-3.5 h-3.5" /> Explain
                    </button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      {/* Risk Explanation Modal */}
      <Modal
        isOpen={!!selectedSupplier}
        onClose={() => setSelectedSupplier(null)}
        title={`Risk Analysis: ${selectedSupplier?.supplier_name || ''}`}
        description={`Composite Risk Score: ${selectedSupplier?.overall_risk_score}/100 (${selectedSupplier?.risk_tier})`}
      >
        {selectedSupplier && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-2.5 rounded-lg bg-zinc-50 border"><p className="text-[10px] text-zinc-400">Financial</p><p className="font-mono font-bold text-sm">{selectedSupplier.financial_risk}</p></div>
              <div className="p-2.5 rounded-lg bg-zinc-50 border"><p className="text-[10px] text-zinc-400">Operational</p><p className="font-mono font-bold text-sm">{selectedSupplier.operational_risk}</p></div>
              <div className="p-2.5 rounded-lg bg-zinc-50 border"><p className="text-[10px] text-zinc-400">Geopolitical</p><p className="font-mono font-bold text-sm">{selectedSupplier.geopolitical_risk}</p></div>
            </div>
            <div>
              <p className="font-semibold text-zinc-900 mb-1.5">Why classified as {selectedSupplier.risk_tier} Risk:</p>
              <ul className="list-disc pl-4 space-y-1 text-zinc-700">
                {(selectedSupplier.risk_reasons || []).map((reason: string, idx: number) => (
                  <li key={idx}>{reason}</li>
                ))}
              </ul>
            </div>
            <div className="p-3 rounded-xl bg-indigo-50/70 border border-indigo-200/70">
              <p className="font-semibold text-indigo-900 flex items-center gap-1 mb-1">
                <Sparkles className="w-3.5 h-3.5" /> Mitigation Recommendation
              </p>
              <p className="text-indigo-800">{selectedSupplier.recommendation}</p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
