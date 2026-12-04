/**
 * ═══════════════════════════════════════════════════════════════════
 * FILE: frontend/src/pages/ForecastingPage.tsx
 * ═══════════════════════════════════════════════════════════════════
 * PURPOSE: Interactive ML Predictive Forecasting & Optimization Hub
 * WHY: Exposes 7 operational machine learning algorithms:
 *      1. Delivery Delay Predictor (Interactive sliders & regression)
 *      2. Commodity Price Forecaster (time-series model with holdout-based intervals)
 *      3. Supplier Strategic Clustering (K-Means)
 *      4. Procurement Anomaly Detector (Isolation Forest)
 *      5. Dynamic Safety Stock & ROP Calculator (EOQ convolution)
 *      6. Bundle Spend Optimization & Volume Rebates
 * USED BY: frontend/src/routes/index.tsx
 * ═══════════════════════════════════════════════════════════════════
 */

// ═══════════════════════════════════════════════════════════════════
// SECTION: Imports and Setup
// ═══════════════════════════════════════════════════════════════════

import React, { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import {
  TrendingUp,
  Cpu,
  Clock,
  AlertOctagon,
  Percent,
  Sliders,
  Sparkles,
  Layers,
  ArrowRight
} from 'lucide-react';
import { forecastingApi } from '@/services/api';
import { Card, CardHeader } from '@/design-system/components/Card';
import { Button } from '@/design-system/components/Button';
import { Badge } from '@/design-system/components/Badge';
import { Skeleton } from '@/design-system/components/Skeleton';
import { AnimatedLineChart } from '@/design-system/charts/AnimatedLineChart';
import {
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableHeaderCell,
  TableCell
} from '@/design-system/components/Table';
import { formatCurrency } from '@/lib/utils';

export const ForecastingPage: React.FC = () => {
  // Model 1: Delay Predictor Interactive Sliders
  const [leadTime, setLeadTime] = useState(18);
  const [deliveryScore, setDeliveryScore] = useState(88);
  const [qualityScore, setQualityScore] = useState(92);
  const [orderQty, setOrderQty] = useState(500);
  const [riskFactor, setRiskFactor] = useState(30);

  // Model 2: Commodity Forecaster State
  const [commodity, setCommodity] = useState('Lithium Carbonate');
  const [horizon, setHorizon] = useState(30);

  // Query Model 1: Delay Prediction
  const { data: delayResult, isLoading: delayLoading } = useQuery({
    queryKey: ['ml-delay', leadTime, deliveryScore, qualityScore, orderQty, riskFactor],
    queryFn: () =>
      forecastingApi.predictDelay({
        lead_time_days: leadTime,
        delivery_score: deliveryScore,
        quality_score: qualityScore,
        order_quantity: orderQty,
        overall_risk: riskFactor,
      }),
  });

  // Query Model 2: Commodity Trend Forecast
  const { data: commodityForecast, isLoading: commLoading } = useQuery({
    queryKey: ['ml-commodity-forecast', commodity, horizon],
    queryFn: () => forecastingApi.getCommodityForecast(commodity, horizon),
  });

  // Query Model 4: Order Anomalies
  const { data: anomalies, isLoading: anomLoading } = useQuery({
    queryKey: ['ml-anomalies'],
    queryFn: () => forecastingApi.getOrderAnomalies(),
  });

  // Query Model 5: Supplier Clusters
  const { data: clusters, isLoading: clusterLoading } = useQuery({
    queryKey: ['ml-clusters'],
    queryFn: () => forecastingApi.getSupplierClusters(),
  });

  // Query Model 7: Bundle Savings
  const { data: bundleSavings } = useQuery({
    queryKey: ['ml-bundle-savings'],
    queryFn: () => forecastingApi.getBundleSavings(),
  });

  return (
    <div className="space-y-6">
      {/* ─── HEADER ─── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-zinc-900">
            ML Forecasting &amp; Optimization
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            7 active algorithms powering predictive supply chain risk and commodity projections
          </p>
        </div>

        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80 text-xs font-mono">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Scikit-Learn ML Engines Active</span>
        </div>
      </div>

      {/* ─── MODEL 1 & 2 GRID ─── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* MODEL 1: Interactive Shipment Delay Predictor */}
        <Card className="lg:col-span-5 flex flex-col justify-between">
          <div>
            <CardHeader
              title="1. Delivery Delay Predictor"
              subtitle="Order-time features estimate delivery delay probability"
            />

            <div className="space-y-3.5 text-xs">
              <div>
                <div className="flex justify-between font-medium text-zinc-700 mb-1">
                  <span>Contracted Lead Time</span>
                  <span className="font-mono text-indigo-600">{leadTime} days</span>
                </div>
                <input
                  type="range"
                  min="5"
                  max="60"
                  value={leadTime}
                  onChange={(e) => setLeadTime(Number(e.target.value))}
                  className="w-full accent-indigo-600"
                />
              </div>

              <div>
                <div className="flex justify-between font-medium text-zinc-700 mb-1">
                  <span>Supplier Historical Delivery SLA</span>
                  <span className="font-mono text-indigo-600">{deliveryScore}%</span>
                </div>
                <input
                  type="range"
                  min="50"
                  max="100"
                  value={deliveryScore}
                  onChange={(e) => setDeliveryScore(Number(e.target.value))}
                  className="w-full accent-indigo-600"
                />
              </div>

              <div>
                <div className="flex justify-between font-medium text-zinc-700 mb-1">
                  <span>Order Quantity Scale</span>
                  <span className="font-mono text-indigo-600">{orderQty} units</span>
                </div>
                <input
                  type="range"
                  min="50"
                  max="2000"
                  step="50"
                  value={orderQty}
                  onChange={(e) => setOrderQty(Number(e.target.value))}
                  className="w-full accent-indigo-600"
                />
              </div>

              <div>
                <div className="flex justify-between font-medium text-zinc-700 mb-1">
                  <span>Geopolitical Risk Factor</span>
                  <span className="font-mono text-indigo-600">{riskFactor} / 100</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={riskFactor}
                  onChange={(e) => setRiskFactor(Number(e.target.value))}
                  className="w-full accent-indigo-600"
                />
              </div>
            </div>
          </div>

          {/* Model Output Card */}
          <div className="mt-5 p-4 rounded-xl bg-zinc-50 border border-zinc-200/80">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-zinc-500 font-medium">Model Inference Output</span>
              <Badge
                variant={
                  delayResult?.delay_probability && delayResult.delay_probability > 0.5
                    ? 'rose'
                    : delayResult?.delay_probability && delayResult.delay_probability > 0.25
                    ? 'amber'
                    : 'emerald'
                }
                size="sm"
              >
                {delayResult?.risk_status || 'Calculating'}
              </Badge>
            </div>

            <div className="grid grid-cols-2 gap-2 text-center pt-1">
              <div className="p-2 rounded-lg bg-white border border-zinc-200/50">
                <span className="text-[10px] uppercase text-zinc-400 font-mono">Predicted Delay</span>
                <p className="text-xl font-bold font-mono text-zinc-900 mt-0.5">
                  +{delayResult?.predicted_delay_days || 0} days
                </p>
              </div>

              <div className="p-2 rounded-lg bg-white border border-zinc-200/50">
                <span className="text-[10px] uppercase text-zinc-400 font-mono">Delay Probability</span>
                <p className="text-xl font-bold font-mono text-indigo-600 mt-0.5">
                  {Math.round((delayResult?.delay_probability || 0) * 100)}%
                </p>
              </div>
            </div>
          </div>
        </Card>

        {/* MODEL 2: Commodity Spot Price Forecaster */}
        <Card className="lg:col-span-7">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-base font-semibold text-zinc-900 tracking-tight">
                2. Commodity Price Forecaster
              </h3>
              <p className="text-xs text-zinc-500 mt-0.5">
                Time-series forecast evaluated against a persistence baseline; historical values and predictions are shown separately.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={commodity}
                onChange={(e) => setCommodity(e.target.value)}
                className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs text-zinc-700 focus:outline-none focus:ring-1 focus:ring-indigo-600"
              >
                <option value="Lithium Carbonate">Lithium Carbonate</option>
                <option value="Semiconductor Silicon">Semiconductor Silicon</option>
                <option value="Copper Cathode">Copper Cathode</option>
                <option value="High Purity Aluminum">High Purity Aluminum</option>
              </select>

              <select
                value={horizon}
                onChange={(e) => setHorizon(Number(e.target.value))}
                className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs text-zinc-700 focus:outline-none focus:ring-1 focus:ring-indigo-600"
              >
                <option value={30}>30 Days</option>
                <option value={60}>60 Days</option>
                <option value={90}>90 Days</option>
              </select>
            </div>
          </div>

          {commLoading ? (
            <Skeleton className="h-64 w-full" />
          ) : commodityForecast ? (
            <div>
              <div className="flex items-center gap-4 text-xs font-mono text-zinc-500 mb-2">
                <span>Current Price: <strong className="text-zinc-900">${commodityForecast.current_price.toLocaleString()}</strong></span>
                <span>Unit: {commodityForecast.unit}</span>
                <span className="flex items-center gap-1 text-zinc-600 font-semibold">
                  <span className="w-2 h-2 rounded-full bg-zinc-500" />
                  Historical
                </span>
                <span className="flex items-center gap-1 text-indigo-600 font-semibold">
                  <span className="w-2 h-2 rounded-full bg-indigo-500" />
                  Forecast
                </span>
              </div>
              <p className="text-[11px] text-zinc-500 mb-3">
                {commodityForecast.data_label} · {commodityForecast.forecast.length} monthly forecast point{commodityForecast.forecast.length === 1 ? '' : 's'}
              </p>
              <AnimatedLineChart
                data={[
                  ...commodityForecast.historical.map((point: any, index: number) => ({
                    date: point.date,
                    historical_price: point.price,
                    predicted_price: index === commodityForecast.historical.length - 1 ? point.price : null,
                  })),
                  ...commodityForecast.forecast.map((point: any) => ({
                    date: point.date,
                    historical_price: null,
                    predicted_price: point.predicted_price,
                    lower_bound: point.lower_bound,
                    upper_bound: point.upper_bound,
                  })),
                ]}
                dataKey="predicted_price"
                secondaryDataKey="historical_price"
                secondaryLabel="Historical"
                lowerBoundKey="lower_bound"
                upperBoundKey="upper_bound"
                valuePrefix="$"
                height={260}
              />
              {commodityForecast.evaluation ? (
                <div className="mt-4 grid grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
                  <div className="rounded-lg border border-zinc-200 p-2"><span className="text-zinc-500">Holdout MAE</span><p className="font-mono font-semibold">{formatCurrency(commodityForecast.evaluation.mae)}</p></div>
                  <div className="rounded-lg border border-zinc-200 p-2"><span className="text-zinc-500">Holdout RMSE</span><p className="font-mono font-semibold">{formatCurrency(commodityForecast.evaluation.rmse)}</p></div>
                  <div className="rounded-lg border border-zinc-200 p-2"><span className="text-zinc-500">Holdout MAPE</span><p className="font-mono font-semibold">{commodityForecast.evaluation.mape_pct}%</p></div>
                  <div className="rounded-lg border border-zinc-200 p-2"><span className="text-zinc-500">Naive baseline MAE</span><p className="font-mono font-semibold">{formatCurrency(commodityForecast.evaluation.baseline_mae)}</p></div>
                  <p className="col-span-2 lg:col-span-4 text-[10px] text-zinc-500">
                    {commodityForecast.evaluation.method} · {commodityForecast.evaluation.validation_strategy} · {commodityForecast.evaluation.beats_baseline_mae ? 'Beats' : 'Does not beat'} the persistence baseline on MAE.
                  </p>
                </div>
              ) : (
                <p className="mt-3 text-[11px] text-amber-700">Not enough historical records to calculate holdout metrics; the display uses a simple drift baseline.</p>
              )}
            </div>
          ) : null}
        </Card>
      </div>

      {/* ─── MODEL 4: PROCUREMENT ANOMALY DETECTOR ─── */}
      <Card>
        <CardHeader
          title="3. Procurement Anomaly Detector (Isolation Forest)"
          subtitle="Unsupervised outlier detection identifying irregular purchase volumes and price variances"
        />

        {anomLoading ? (
          <Skeleton className="h-48 w-full" />
        ) : anomalies ? (
          <Table>
            <TableHead>
              <tr>
                <TableHeaderCell>Order ID</TableHeaderCell>
                <TableHeaderCell>Item Description</TableHeaderCell>
                <TableHeaderCell>Quantity</TableHeaderCell>
                <TableHeaderCell>Committed Spend</TableHeaderCell>
                <TableHeaderCell>Algorithm Verdict</TableHeaderCell>
                <TableHeaderCell>Reason / Explanation</TableHeaderCell>
              </tr>
            </TableHead>
            <TableBody>
              {anomalies.map((a: any) => (
                <TableRow key={a.id} className={a.is_anomaly ? 'bg-rose-50/30' : undefined}>
                  <TableCell>
                    <span className="font-mono text-xs text-zinc-700">PO-{String(a.id).padStart(5, '0')}</span>
                  </TableCell>
                  <TableCell>
                    <span className="font-medium text-zinc-900">{a.item_name}</span>
                  </TableCell>
                  <TableCell>
                    <span className="font-mono text-zinc-700">{a.quantity} units</span>
                  </TableCell>
                  <TableCell>
                    <span className="font-mono font-semibold text-zinc-900">{formatCurrency(a.total_usd)}</span>
                  </TableCell>
                  <TableCell>
                    <Badge variant={a.is_anomaly ? 'rose' : 'emerald'} size="sm">
                      {a.is_anomaly ? 'Outlier Detected' : 'Normal Pattern'}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <span className="text-xs text-zinc-500">{a.anomaly_reason}</span>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : null}
      </Card>

      {/* ─── MODEL 7: BUNDLE SAVINGS & VENDOR CONSOLIDATION ─── */}
      {bundleSavings && (
        <Card className="bg-gradient-to-r from-emerald-50/30 via-white to-white border-emerald-100">
          <CardHeader
            title="4. Cost Optimization &amp; Volume Rebate Engine"
            subtitle={`Analyzed ${formatCurrency(bundleSavings.total_analyzed_spend)} in cumulative contracts`}
          />

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
            {bundleSavings.recommendations.map((rec, i) => (
              <div key={i} className="p-3.5 rounded-xl border border-zinc-200/80 bg-white">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-semibold text-zinc-900">{rec.strategy}</span>
                  <Badge variant="emerald" size="sm">
                    Save {formatCurrency(rec.estimated_savings_usd)}
                  </Badge>
                </div>
                <p className="text-[11px] text-zinc-500 leading-relaxed">{rec.action}</p>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
};
