/**
 * ═══════════════════════════════════════════════════════════════════
 * FILE: frontend/src/pages/SuppliersPage.tsx
 * ═══════════════════════════════════════════════════════════════════
 * PURPOSE: Supplier Directory, Scorecard Analytics & RBAC Edit Gateway
 * WHY: Manages vendor directory with strict role enforcement:
 *      - OWNER: Direct add, edit, and deletion privileges
 *      - MANAGER: Propose Edit Requests routed to Owner approval queue
 *      - DATA_ANALYST: Read-only analytics inspection
 *      - WORKER: 403 Forbidden (guarded by ProtectedRoute)
 * USED BY: frontend/src/routes/index.tsx
 * ═══════════════════════════════════════════════════════════════════
 */

// ═══════════════════════════════════════════════════════════════════
// SECTION: Imports and Setup
// ═══════════════════════════════════════════════════════════════════

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  Truck,
  Plus,
  Search,
  Filter,
  Edit2,
  Trash2,
  Send,
  CheckCircle2,
  ShieldCheck,
  AlertCircle
} from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { suppliersApi, managerApi } from '@/services/api';
import { Supplier } from '@/types';
import { Card, CardHeader } from '@/design-system/components/Card';
import { Button } from '@/design-system/components/Button';
import { Input } from '@/design-system/components/Input';
import { Badge } from '@/design-system/components/Badge';
import { Modal } from '@/design-system/components/Modal';
import { Skeleton } from '@/design-system/components/Skeleton';
import {
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableHeaderCell,
  TableCell
} from '@/design-system/components/Table';
import { formatCurrency } from '@/lib/utils';

export const SuppliersPage: React.FC = () => {
  const { user } = useAuthStore();
  const queryClient = useQueryClient();

  const isOwner = user?.role === 'OWNER';
  const isManager = user?.role === 'MANAGER';
  const isAnalyst = user?.role === 'DATA_ANALYST';

  // Filters state
  const [search, setSearch] = useState('');
  const [industryFilter, setIndustryFilter] = useState('');
  const [tierFilter, setTierFilter] = useState('');

  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isRequestModalOpen, setIsRequestModalOpen] = useState(false);
  const [selectedSupplier, setSelectedSupplier] = useState<Supplier | null>(null);

  // Form fields state
  const [formName, setFormName] = useState('');
  const [formCountry, setFormCountry] = useState('US');
  const [formIndustry, setFormIndustry] = useState('Semiconductors');
  const [formTier, setFormTier] = useState('Tier 1');
  const [formQuality, setFormQuality] = useState(90.0);
  const [formDelivery, setFormDelivery] = useState(90.0);
  const [formLeadTime, setFormLeadTime] = useState(14);
  const [formRisk, setFormRisk] = useState<'Low' | 'Medium' | 'High' | 'Critical'>('Low');
  const [requestReason, setRequestReason] = useState('');

  // Query suppliers
  const { data: suppliers, isLoading } = useQuery({
    queryKey: ['suppliers', search, industryFilter, tierFilter],
    queryFn: () =>
      suppliersApi.getAll({
        search: search || undefined,
        industry: industryFilter || undefined,
        tier: tierFilter || undefined,
      }),
  });

  // Owner direct create mutation
  const createMutation = useMutation({
    mutationFn: (data: Partial<Supplier>) => suppliersApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['suppliers'] });
      toast.success('Supplier created successfully');
      setIsAddModalOpen(false);
      resetForm();
    },
    onError: (err: any) => toast.error('Creation failed', { description: err.message }),
  });

  // Owner direct update mutation
  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<Supplier> }) =>
      suppliersApi.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['suppliers'] });
      toast.success('Supplier updated successfully');
      setIsEditModalOpen(false);
      resetForm();
    },
    onError: (err: any) => toast.error('Update failed', { description: err.message }),
  });

  // Owner direct delete mutation
  const deleteMutation = useMutation({
    mutationFn: (id: number) => suppliersApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['suppliers'] });
      toast.success('Supplier deleted');
    },
    onError: (err: any) => toast.error('Delete failed', { description: err.message }),
  });

  // Manager proposal mutation
  const requestMutation = useMutation({
    mutationFn: (payload: any) => managerApi.submitEditRequest(payload),
    onSuccess: () => {
      toast.success('Edit request submitted to Owner for review');
      setIsRequestModalOpen(false);
      setRequestReason('');
    },
    onError: (err: any) => toast.error('Submission failed', { description: err.message }),
  });

  const resetForm = () => {
    setFormName('');
    setFormCountry('US');
    setFormIndustry('Semiconductors');
    setFormTier('Tier 1');
    setFormQuality(90);
    setFormDelivery(90);
    setFormLeadTime(14);
    setFormRisk('Low');
    setSelectedSupplier(null);
  };

  const openEditModal = (s: Supplier) => {
    setSelectedSupplier(s);
    setFormName(s.name);
    setFormCountry(s.country_code);
    setFormIndustry(s.industry);
    setFormTier(s.tier);
    setFormQuality(s.quality_score);
    setFormDelivery(s.delivery_score);
    setFormLeadTime(s.lead_time_days);
    setFormRisk(s.risk_level);

    if (isOwner) {
      setIsEditModalOpen(true);
    } else if (isManager) {
      setIsRequestModalOpen(true);
    }
  };

  const handleSaveSupplier = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedSupplier) {
      updateMutation.mutate({
        id: selectedSupplier.id,
        data: {
          name: formName,
          country_code: formCountry,
          industry: formIndustry,
          tier: formTier,
          quality_score: Number(formQuality),
          delivery_score: Number(formDelivery),
          lead_time_days: Number(formLeadTime),
          risk_level: formRisk,
        },
      });
    } else {
      createMutation.mutate({
        name: formName,
        country_code: formCountry,
        industry: formIndustry,
        tier: formTier,
        quality_score: Number(formQuality),
        delivery_score: Number(formDelivery),
        lead_time_days: Number(formLeadTime),
        risk_level: formRisk,
        spend_usd: 0,
        status: 'Active',
      });
    }
  };

  const handleSubmitManagerRequest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSupplier) return;

    requestMutation.mutate({
      target_entity: 'supplier',
      target_id: selectedSupplier.id,
      action_type: 'UPDATE',
      requested_changes: {
        lead_time_days: Number(formLeadTime),
        quality_score: Number(formQuality),
        delivery_score: Number(formDelivery),
        risk_level: formRisk,
      },
      reason: requestReason || 'Operational parameters updated per supplier review.',
    });
  };

  const riskBadgeColors: Record<string, 'emerald' | 'amber' | 'rose'> = {
    Low: 'emerald',
    Medium: 'amber',
    High: 'rose',
    Critical: 'rose',
  };

  return (
    <div className="space-y-6">
      {/* ─── HEADER ─── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-zinc-900">Supplier Directory</h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Performance scorecards, lead times, spend commitments, and governance
          </p>
        </div>

        {isOwner && (
          <Button
            variant="primary"
            size="sm"
            icon={<Plus className="w-3.5 h-3.5" />}
            onClick={() => {
              resetForm();
              setIsAddModalOpen(true);
            }}
          >
            Add New Supplier
          </Button>
        )}
      </div>

      {/* ─── FILTERS BAR ─── */}
      <Card className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Input
            placeholder="Search suppliers by name..."
            icon={<Search className="w-4 h-4" />}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <select
            value={industryFilter}
            onChange={(e) => setIndustryFilter(e.target.value)}
            className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-700 focus:outline-none focus:ring-1 focus:ring-indigo-600"
          >
            <option value="">All Industries</option>
            <option value="Semiconductors">Semiconductors</option>
            <option value="Raw Materials">Raw Materials</option>
            <option value="Electronics">Electronics</option>
            <option value="Mechanical">Mechanical</option>
            <option value="Packaging">Packaging</option>
            <option value="Chemicals">Chemicals</option>
          </select>

          <select
            value={tierFilter}
            onChange={(e) => setTierFilter(e.target.value)}
            className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-700 focus:outline-none focus:ring-1 focus:ring-indigo-600"
          >
            <option value="">All Tiers</option>
            <option value="Tier 1">Tier 1 (Strategic)</option>
            <option value="Tier 2">Tier 2 (Preferred)</option>
          </select>
        </div>
      </Card>

      {/* ─── SUPPLIERS TABLE ─── */}
      {isLoading ? (
        <Skeleton className="h-96 w-full rounded-xl" />
      ) : suppliers && suppliers.length > 0 ? (
        <Table>
          <TableHead>
            <tr>
              <TableHeaderCell>Supplier Name</TableHeaderCell>
              <TableHeaderCell>Industry &amp; Origin</TableHeaderCell>
              <TableHeaderCell>Tier</TableHeaderCell>
              <TableHeaderCell>Quality Index</TableHeaderCell>
              <TableHeaderCell>On-Time Delivery</TableHeaderCell>
              <TableHeaderCell>Lead Time</TableHeaderCell>
              <TableHeaderCell>Committed Spend</TableHeaderCell>
              <TableHeaderCell>Risk Status</TableHeaderCell>
              <TableHeaderCell className="text-right">Actions</TableHeaderCell>
            </tr>
          </TableHead>
          <TableBody>
            {suppliers.map((s) => (
              <TableRow key={s.id}>
                <TableCell>
                  <div className="font-semibold text-zinc-900">{s.name}</div>
                  <div className="text-[11px] text-zinc-400">{s.contact_email || 'No email recorded'}</div>
                </TableCell>
                <TableCell>
                  <span className="font-medium text-zinc-800">{s.industry}</span>
                  <span className="text-zinc-400 text-xs ml-1.5 font-mono">[{s.country_code}]</span>
                </TableCell>
                <TableCell>
                  <Badge variant={s.tier === 'Tier 1' ? 'indigo' : 'zinc'} size="sm">
                    {s.tier}
                  </Badge>
                </TableCell>
                <TableCell>
                  <span className="font-mono font-medium text-zinc-900">{s.quality_score}%</span>
                </TableCell>
                <TableCell>
                  <span className="font-mono font-medium text-zinc-900">{s.delivery_score}%</span>
                </TableCell>
                <TableCell>
                  <span className="font-mono text-zinc-700">{s.lead_time_days} days</span>
                </TableCell>
                <TableCell>
                  <span className="font-mono font-semibold text-zinc-900">
                    {formatCurrency(s.spend_usd)}
                  </span>
                </TableCell>
                <TableCell>
                  <Badge variant={riskBadgeColors[s.risk_level] || 'zinc'} size="sm">
                    {s.risk_level}
                  </Badge>
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex items-center justify-end gap-1.5">
                    {isOwner && (
                      <>
                        <button
                          onClick={() => openEditModal(s)}
                          className="p-1 text-zinc-400 hover:text-indigo-600 transition-colors"
                          title="Direct Edit (Owner)"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => {
                            if (confirm(`Are you sure you want to delete ${s.name}?`)) {
                              deleteMutation.mutate(s.id);
                            }
                          }}
                          className="p-1 text-zinc-400 hover:text-rose-600 transition-colors"
                          title="Delete Supplier (Owner)"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}

                    {isManager && (
                      <button
                        onClick={() => openEditModal(s)}
                        className="inline-flex items-center gap-1 text-[11px] text-indigo-600 hover:text-indigo-800 bg-indigo-50 px-2 py-1 rounded border border-indigo-200/50 font-medium"
                      >
                        <Send className="w-3 h-3" />
                        Request Edit
                      </button>
                    )}

                    {isAnalyst && (
                      <span className="text-[11px] font-mono text-zinc-400">Read-Only</span>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : (
        <Card className="py-12 text-center text-zinc-500 text-xs">
          No suppliers found matching the active filters.
        </Card>
      )}

      {/* ─── MODAL: OWNER ADD/EDIT SUPPLIER ─── */}
      <Modal
        isOpen={isAddModalOpen || isEditModalOpen}
        onClose={() => {
          setIsAddModalOpen(false);
          setIsEditModalOpen(false);
          resetForm();
        }}
        title={selectedSupplier ? 'Edit Supplier (Owner Direct)' : 'Add New Supplier'}
        description="Direct administrative updates to enterprise vendor registry."
      >
        <form onSubmit={handleSaveSupplier} className="space-y-3.5">
          <Input
            label="Supplier Company Name"
            value={formName}
            onChange={(e) => setFormName(e.target.value)}
            required
          />

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Country Code (e.g. US, TW, DE)"
              value={formCountry}
              onChange={(e) => setFormCountry(e.target.value)}
              required
            />
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Industry</label>
              <select
                value={formIndustry}
                onChange={(e) => setFormIndustry(e.target.value)}
                className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-700 focus:outline-none focus:ring-1 focus:ring-indigo-600"
              >
                <option value="Semiconductors">Semiconductors</option>
                <option value="Raw Materials">Raw Materials</option>
                <option value="Electronics">Electronics</option>
                <option value="Mechanical">Mechanical</option>
                <option value="Packaging">Packaging</option>
                <option value="Chemicals">Chemicals</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <Input
              label="Quality Score (%)"
              type="number"
              step="0.1"
              value={formQuality}
              onChange={(e) => setFormQuality(Number(e.target.value))}
            />
            <Input
              label="Delivery Score (%)"
              type="number"
              step="0.1"
              value={formDelivery}
              onChange={(e) => setFormDelivery(Number(e.target.value))}
            />
            <Input
              label="Lead Time (Days)"
              type="number"
              value={formLeadTime}
              onChange={(e) => setFormLeadTime(Number(e.target.value))}
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-zinc-100">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setIsAddModalOpen(false);
                setIsEditModalOpen(false);
              }}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={createMutation.isPending || updateMutation.isPending}
            >
              Save Supplier
            </Button>
          </div>
        </form>
      </Modal>

      {/* ─── MODAL: MANAGER PROPOSE EDIT REQUEST ─── */}
      <Modal
        isOpen={isRequestModalOpen}
        onClose={() => setIsRequestModalOpen(false)}
        title="Propose Supplier Edit (Manager Approval Flow)"
        description={`Submit proposed changes for "${selectedSupplier?.name}" to the Owner.`}
      >
        <form onSubmit={handleSubmitManagerRequest} className="space-y-3.5">
          <div className="p-3 bg-amber-50/60 border border-amber-200/80 rounded-xl text-xs text-amber-800 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <strong>RBAC Policy:</strong> As Manager, direct modifications to database tables are
              restricted. Your requested changes will enter the Owner Approval Queue.
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Proposed Lead Time (Days)"
              type="number"
              value={formLeadTime}
              onChange={(e) => setFormLeadTime(Number(e.target.value))}
            />
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Proposed Risk Tier</label>
              <select
                value={formRisk}
                onChange={(e) => setFormRisk(e.target.value as any)}
                className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-700 focus:outline-none focus:ring-1 focus:ring-indigo-600"
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
                <option value="Critical">Critical</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1.5">
              Business Justification / Reason for Owner
            </label>
            <textarea
              value={requestReason}
              onChange={(e) => setRequestReason(e.target.value)}
              placeholder="e.g. Supplier notified of 4-day shipping improvement due to air charter freight route..."
              rows={3}
              className="w-full rounded-lg border border-zinc-200 p-3 text-xs text-zinc-900 focus:outline-none focus:ring-1 focus:ring-indigo-600"
              required
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-zinc-100">
            <Button type="button" variant="outline" size="sm" onClick={() => setIsRequestModalOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              icon={<Send className="w-3.5 h-3.5" />}
              isLoading={requestMutation.isPending}
            >
              Submit to Owner
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
