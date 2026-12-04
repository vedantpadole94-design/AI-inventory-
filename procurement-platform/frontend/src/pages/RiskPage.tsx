/**
 * ═══════════════════════════════════════════════════════════════════
 * FILE: frontend/src/pages/RiskPage.tsx
 * ═══════════════════════════════════════════════════════════════════
 * PURPOSE: Supplier Risk Matrix & Vulnerability Assessment Dashboard
 * WHY: Visualizes multi-dimensional supplier risk (Financial, Operational,
 *      Geopolitical) to trigger proactive dual-sourcing mitigations.
 * USED BY: frontend/src/routes/index.tsx
 * ═══════════════════════════════════════════════════════════════════
 */

// ═══════════════════════════════════════════════════════════════════
// SECTION: Imports and Setup
// ═══════════════════════════════════════════════════════════════════

import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { ShieldAlert, AlertTriangle, CheckCircle2, ShieldCheck, MapPin } from 'lucide-react';
import { analyticsApi } from '@/services/api';
import { RiskAssessment } from '@/types';
import { Card, CardHeader } from '@/design-system/components/Card';
import { Badge } from '@/design-system/components/Badge';
import { Skeleton } from '@/design-system/components/Skeleton';
import {
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableHeaderCell,
  TableCell
} from '@/design-system/components/Table';

export const RiskPage: React.FC = () => {
  const { data: riskMatrix, isLoading } = useQuery({
    queryKey: ['risk-matrix'],
    queryFn: () => analyticsApi.getRiskMatrix(),
  });

  const getRiskTier = (score: number): { label: string; variant: 'emerald' | 'amber' | 'rose' } => {
    if (score >= 45) return { label: 'High Exposure', variant: 'rose' };
    if (score >= 25) return { label: 'Moderate Risk', variant: 'amber' };
    return { label: 'Low Risk', variant: 'emerald' };
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-zinc-900">
          Supplier Risk Matrix &amp; Vulnerability Assessment
        </h1>
        <p className="text-xs text-zinc-500 mt-0.5">
          Multi-criteria decision analysis spanning financial stability, operational continuity, and geopolitical friction
        </p>
      </div>

      {/* Risk Quadrants Overview */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="border-emerald-100 bg-emerald-50/20">
          <div className="flex items-center gap-2 mb-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <h3 className="text-xs font-semibold text-emerald-900">Tier 1 Core Stable</h3>
          </div>
          <p className="text-[11px] text-zinc-600 leading-relaxed">
            Suppliers with composite vulnerability &lt; 25.0. Financial metrics and maritime corridors verify continuous operations.
          </p>
        </Card>

        <Card className="border-amber-100 bg-amber-50/20">
          <div className="flex items-center gap-2 mb-2">
            <AlertTriangle className="w-4 h-4 text-amber-600" />
            <h3 className="text-xs font-semibold text-amber-900">Watchlist / Moderate</h3>
          </div>
          <p className="text-[11px] text-zinc-600 leading-relaxed">
            Suppliers scoring between 25.0 and 45.0. Recommended 15-day safety buffer stock additions.
          </p>
        </Card>

        <Card className="border-rose-100 bg-rose-50/20">
          <div className="flex items-center gap-2 mb-2">
            <ShieldAlert className="w-4 h-4 text-rose-600" />
            <h3 className="text-xs font-semibold text-rose-900">Critical Multi-Sourcing Mandate</h3>
          </div>
          <p className="text-[11px] text-zinc-600 leading-relaxed">
            Suppliers scoring &gt; 45.0. Elevated geopolitical or shipment friction; immediate secondary vendor onboarding mandatory.
          </p>
        </Card>
      </div>

      {/* Detailed Risk Assessments Table */}
      <Card>
        <CardHeader
          title="Active Supplier Risk Registry"
          subtitle="Real-time multi-factor index scoring and automated mitigation plans"
        />

        {isLoading ? (
          <Skeleton className="h-72 w-full" />
        ) : riskMatrix && riskMatrix.length > 0 ? (
          <Table>
            <TableHead>
              <tr>
                <TableHeaderCell>Supplier</TableHeaderCell>
                <TableHeaderCell>Industry</TableHeaderCell>
                <TableHeaderCell>Financial Risk</TableHeaderCell>
                <TableHeaderCell>Operational Risk</TableHeaderCell>
                <TableHeaderCell>Geopolitical Risk</TableHeaderCell>
                <TableHeaderCell>Composite Score</TableHeaderCell>
                <TableHeaderCell>Recommended Mitigation Strategy</TableHeaderCell>
              </tr>
            </TableHead>
            <TableBody>
              {riskMatrix.map((r) => {
                const tier = getRiskTier(r.overall_risk_score);
                return (
                  <TableRow key={r.id}>
                    <TableCell>
                      <span className="font-semibold text-zinc-900">{r.supplier_name}</span>
                    </TableCell>
                    <TableCell>
                      <span className="text-zinc-700">{r.industry}</span>
                    </TableCell>
                    <TableCell>
                      <span className="font-mono text-zinc-700">{r.financial_risk}%</span>
                    </TableCell>
                    <TableCell>
                      <span className="font-mono text-zinc-700">{r.operational_risk}%</span>
                    </TableCell>
                    <TableCell>
                      <span className="font-mono text-zinc-700">{r.geopolitical_risk}%</span>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-zinc-900">
                          {r.overall_risk_score}
                        </span>
                        <Badge variant={tier.variant} size="sm">
                          {tier.label}
                        </Badge>
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="text-xs text-zinc-600 leading-relaxed">
                        {r.mitigation_plan}
                      </span>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        ) : (
          <div className="py-8 text-center text-xs text-zinc-500">
            No risk assessments recorded.
          </div>
        )}
      </Card>
    </div>
  );
};
