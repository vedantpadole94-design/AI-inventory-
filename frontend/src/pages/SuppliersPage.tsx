/**
 * ═══════════════════════════════════════════════════════════════════
 * FILE: frontend/src/pages/SuppliersPage.tsx
 * ═══════════════════════════════════════════════════════════════════
 * PURPOSE: Paginated Supplier Directory, Filtering, Sorting, Export & Management
 * ═══════════════════════════════════════════════════════════════════
 */

import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  Plus,
  Search,
  Edit2,
  Ban,
  Download,
  Eye,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { suppliersApi } from '@/services/api';
import { Supplier } from '@/types';
import { hasPermission } from '@/lib/permissions';
import { Card } from '@/design-system/components/Card';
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
  TableCell,
} from '@/design-system/components/Table';
import { formatCurrency } from '@/lib/utils';

const COUNTRIES = ['US', 'DE', 'TW', 'JP', 'KR', 'CN', 'SE', 'VN', 'AU', 'CA', 'SG', 'IN', 'GB', 'FR', 'MX'];

export const SuppliersPage: React.FC = () => {
  const { user } = useAuthStore();
  const queryClient = useQueryClient();

  const canManage = hasPermission(user?.role, 'suppliers:manage');
  const canExport = hasPermission(user?.role, 'reports:export');
  const isWorker = user?.role === 'WORKER';

  const [search, setSearch] = useState('');
  const [countryFilter, setCountryFilter] = useState('');
  const [tierFilter, setTierFilter] = useState('');
  const [riskFilter, setRiskFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sortBy, setSortBy] = useState('spend_usd');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const pageSize = 15;

  // Modals
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [deactivateTarget, setDeactivateTarget] = useState<Supplier | null>(null);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);

  // Form fields
  const [formName, setFormName] = useState('');
  const [formCountry, setFormCountry] = useState('US');
  const [formIndustry, setFormIndustry] = useState('Semiconductors');
  const [formCommodity, setFormCommodity] = useState('Semiconductor Silicon');
  const [formTier, setFormTier] = useState('Tier 1');
  const [formQuality, setFormQuality] = useState(90.0);
  const [formDelivery, setFormDelivery] = useState(90.0);
  const [formLeadTime, setFormLeadTime] = useState(14);
  const [formRisk, setFormRisk] = useState<'Low' | 'Medium' | 'High' | 'Critical'>('Low');
  const [formStatus, setFormStatus] = useState<'Active' | 'Onboarding' | 'Suspended' | 'Inactive'>('Active');
  const [formEmail, setFormEmail] = useState('');

  const { data, isLoading, error } = useQuery({
    queryKey: ['suppliers-paginated', search, countryFilter, tierFilter, riskFilter, statusFilter, sortBy, sortDir, page],
    queryFn: () =>
      suppliersApi.getPaginated({
        search: search || undefined,
        country_code: countryFilter || undefined,
        tier: tierFilter || undefined,
        risk_level: riskFilter || undefined,
        status_filter: statusFilter || undefined,
        sort_by: sortBy,
        sort_dir: sortDir,
        page,
        page_size: pageSize,
      }),
  });

  const createMutation = useMutation({
    mutationFn: (payload: Partial<Supplier>) => suppliersApi.create(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['suppliers-paginated'] });
      toast.success('Supplier added successfully');
      setIsFormModalOpen(false);
      resetForm();
    },
    onError: (err: any) => toast.error('Creation failed', { description: err.message }),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: Partial<Supplier> }) =>
      suppliersApi.update(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['suppliers-paginated'] });
      toast.success('Supplier updated successfully');
      setIsFormModalOpen(false);
      resetForm();
    },
    onError: (err: any) => toast.error('Update failed', { description: err.message }),
  });

  const deactivateMutation = useMutation({
    mutationFn: (id: number) => suppliersApi.deactivate(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['suppliers-paginated'] });
      toast.success('Supplier deactivated');
      setDeactivateTarget(null);
    },
    onError: (err: any) => toast.error('Deactivation failed', { description: err.message }),
  });

  const resetForm = () => {
    setEditingSupplier(null);
    setFormName('');
    setFormCountry('US');
    setFormIndustry('Semiconductors');
    setFormCommodity('Semiconductor Silicon');
    setFormTier('Tier 1');
    setFormQuality(90);
    setFormDelivery(90);
    setFormLeadTime(14);
    setFormRisk('Low');
    setFormStatus('Active');
    setFormEmail('');
  };

  const openEditModal = (s: Supplier) => {
    setEditingSupplier(s);
    setFormName(s.name);
    setFormCountry(s.country_code);
    setFormIndustry(s.industry);
    setFormCommodity(s.commodity || s.industry);
    setFormTier(s.tier);
    setFormQuality(s.quality_score);
    setFormDelivery(s.delivery_score);
    setFormLeadTime(s.lead_time_days);
    setFormRisk(s.risk_level);
    setFormStatus((s.status as any) || 'Active');
    setFormEmail(s.contact_email || '');
    setIsFormModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (formQuality < 0 || formQuality > 100 || formDelivery < 0 || formDelivery > 100) {
      toast.error('Quality and Delivery scores must be between 0 and 100.');
      return;
    }
    const payload: Partial<Supplier> = {
      name: formName.trim(),
      country_code: formCountry.toUpperCase(),
      industry: formIndustry,
      commodity: formCommodity,
      tier: formTier,
      quality_score: Number(formQuality),
      delivery_score: Number(formDelivery),
      lead_time_days: Number(formLeadTime),
      risk_level: formRisk,
      status: formStatus,
      contact_email: formEmail || undefined,
    };
    if (editingSupplier) {
      updateMutation.mutate({ id: editingSupplier.id, payload });
    } else {
      createMutation.mutate(payload);
    }
  };

  const toggleSort = (col: string) => {
    if (sortBy === col) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortDir('desc');
    }
    setPage(1);
  };

  const riskBadgeColors: Record<string, 'emerald' | 'amber' | 'rose'> = {
    Low: 'emerald',
    Medium: 'amber',
    High: 'rose',
    Critical: 'rose',
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-zinc-900">Suppliers Management</h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            {data ? `${data.total} registered suppliers across 15 countries` : 'Global supplier registry & performance scorecards'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {canExport && (
            <Button
              variant="outline"
              size="sm"
              icon={<Download className="w-3.5 h-3.5" />}
              onClick={() =>
                suppliersApi
                  .exportCSV({
                    search: search || undefined,
                    country_code: countryFilter || undefined,
                    tier: tierFilter || undefined,
                    risk_level: riskFilter || undefined,
                    status_filter: statusFilter || undefined,
                  })
                  .then(() => toast.success('Suppliers CSV exported'))
                  .catch((err) => toast.error('Export failed', { description: err.message }))
              }
            >
              Export CSV
            </Button>
          )}
          {canManage && (
            <Button
              variant="primary"
              size="sm"
              icon={<Plus className="w-3.5 h-3.5" />}
              onClick={() => {
                resetForm();
                setIsFormModalOpen(true);
              }}
            >
              Add Supplier
            </Button>
          )}
        </div>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <Input
            placeholder="Search supplier or commodity..."
            icon={<Search className="w-4 h-4" />}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />

          <select
            value={countryFilter}
            onChange={(e) => {
              setCountryFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by country"
            className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-700"
          >
            <option value="">All Countries</option>
            {COUNTRIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <select
            value={tierFilter}
            onChange={(e) => {
              setTierFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by tier"
            className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-700"
          >
            <option value="">All Tiers</option>
            <option value="Tier 1">Tier 1</option>
            <option value="Tier 2">Tier 2</option>
            <option value="Tier 3">Tier 3</option>
          </select>

          <select
            value={riskFilter}
            onChange={(e) => {
              setRiskFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by risk"
            className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-700"
          >
            <option value="">All Risk Levels</option>
            <option value="Low">Low Risk</option>
            <option value="Medium">Medium Risk</option>
            <option value="High">High Risk</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by status"
            className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-700"
          >
            <option value="">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Onboarding">Onboarding</option>
            <option value="Suspended">Suspended</option>
            <option value="Inactive">Inactive</option>
          </select>
        </div>
      </Card>

      {/* Table */}
      {isLoading ? (
        <Skeleton className="h-96 w-full rounded-xl" />
      ) : error ? (
        <Card className="p-8 text-center text-xs text-rose-600">{(error as Error).message}</Card>
      ) : data && data.items.length > 0 ? (
        <>
          <Table>
            <TableHead>
              <tr>
                <TableHeaderCell>ID</TableHeaderCell>
                <TableHeaderCell>
                  <button type="button" onClick={() => toggleSort('name')} className="inline-flex items-center gap-1 hover:text-zinc-900">
                    Supplier <ArrowUpDown className="w-3 h-3" />
                  </button>
                </TableHeaderCell>
                <TableHeaderCell>Country &amp; Category</TableHeaderCell>
                <TableHeaderCell>Tier</TableHeaderCell>
                <TableHeaderCell>
                  <button type="button" onClick={() => toggleSort('quality_score')} className="inline-flex items-center gap-1 hover:text-zinc-900">
                    Quality <ArrowUpDown className="w-3 h-3" />
                  </button>
                </TableHeaderCell>
                <TableHeaderCell>
                  <button type="button" onClick={() => toggleSort('delivery_score')} className="inline-flex items-center gap-1 hover:text-zinc-900">
                    Delivery <ArrowUpDown className="w-3 h-3" />
                  </button>
                </TableHeaderCell>
                <TableHeaderCell>Lead Time</TableHeaderCell>
                {!isWorker && (
                  <TableHeaderCell>
                    <button type="button" onClick={() => toggleSort('spend_usd')} className="inline-flex items-center gap-1 hover:text-zinc-900">
                      Total Spend <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </TableHeaderCell>
                )}
                <TableHeaderCell>Risk</TableHeaderCell>
                <TableHeaderCell>Status</TableHeaderCell>
                <TableHeaderCell className="text-right">Actions</TableHeaderCell>
              </tr>
            </TableHead>
            <TableBody>
              {data.items.map((s) => (
                <TableRow key={s.id}>
                  <TableCell>
                    <span className="font-mono text-[11px] text-zinc-500">{s.supplier_code || `SUP-${s.id}`}</span>
                  </TableCell>
                  <TableCell>
                    {!isWorker ? (
                      <Link to={`/suppliers/${s.id}`} className="font-semibold text-zinc-900 hover:text-indigo-600">
                        {s.name}
                      </Link>
                    ) : (
                      <span className="font-semibold text-zinc-900">{s.name}</span>
                    )}
                    <div className="text-[11px] text-zinc-400">{s.commodity || s.industry}</div>
                  </TableCell>
                  <TableCell>
                    <span className="font-mono text-xs text-zinc-700">{s.country_code}</span>
                    <span className="text-xs text-zinc-500 ml-1.5">{s.industry}</span>
                  </TableCell>
                  <TableCell>
                    <Badge variant={s.tier === 'Tier 1' ? 'indigo' : 'zinc'} size="sm">{s.tier}</Badge>
                  </TableCell>
                  <TableCell><span className="font-mono">{s.quality_score}%</span></TableCell>
                  <TableCell><span className="font-mono">{s.delivery_score}%</span></TableCell>
                  <TableCell><span className="font-mono">{s.lead_time_days}d</span></TableCell>
                  {!isWorker && (
                    <TableCell><span className="font-mono font-semibold text-zinc-900">{formatCurrency(s.spend_usd)}</span></TableCell>
                  )}
                  <TableCell>
                    <Badge variant={riskBadgeColors[s.risk_level] || 'zinc'} size="sm">{s.risk_level}</Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant={s.status === 'Active' ? 'emerald' : 'zinc'} size="sm">{s.status}</Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      {!isWorker && (
                        <Link to={`/suppliers/${s.id}`} className="p-1 text-zinc-400 hover:text-indigo-600" title="View Details">
                          <Eye className="w-3.5 h-3.5" />
                        </Link>
                      )}
                      {canManage && (
                        <>
                          <button type="button" onClick={() => openEditModal(s)} className="p-1 text-zinc-400 hover:text-indigo-600" title="Edit Supplier">
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          {s.status !== 'Inactive' && (
                            <button type="button" onClick={() => setDeactivateTarget(s)} className="p-1 text-zinc-400 hover:text-rose-600" title="Deactivate Supplier">
                              <Ban className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          {/* Pagination */}
          <div className="flex items-center justify-between text-xs text-zinc-500">
            <span>
              Page {data.page} of {data.total_pages} ({data.total} suppliers)
            </span>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} icon={<ChevronLeft className="w-3.5 h-3.5" />}>
                Previous
              </Button>
              <Button variant="outline" size="sm" disabled={page >= data.total_pages} onClick={() => setPage((p) => p + 1)} icon={<ChevronRight className="w-3.5 h-3.5" />}>
                Next
              </Button>
            </div>
          </div>
        </>
      ) : (
        <Card className="py-12 text-center text-zinc-500 text-xs">
          No suppliers found matching active filters.
        </Card>
      )}

      {/* Add/Edit Modal */}
      <Modal
        isOpen={isFormModalOpen}
        onClose={() => {
          setIsFormModalOpen(false);
          resetForm();
        }}
        title={editingSupplier ? 'Edit Supplier' : 'Add New Supplier'}
        description="Persist supplier profile, SLA metrics, and status in database."
      >
        <form onSubmit={handleSave} className="space-y-3.5">
          <Input label="Supplier Name" value={formName} onChange={(e) => setFormName(e.target.value)} required />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Country Code" value={formCountry} onChange={(e) => setFormCountry(e.target.value)} required />
            <Input label="Contact Email" type="email" value={formEmail} onChange={(e) => setFormEmail(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Industry</label>
              <select value={formIndustry} onChange={(e) => setFormIndustry(e.target.value)} className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-xs">
                <option value="Semiconductors">Semiconductors</option>
                <option value="Raw Materials">Raw Materials</option>
                <option value="Electronics">Electronics</option>
                <option value="Mechanical">Mechanical</option>
                <option value="Packaging">Packaging</option>
                <option value="Chemicals">Chemicals</option>
              </select>
            </div>
            <Input label="Primary Commodity" value={formCommodity} onChange={(e) => setFormCommodity(e.target.value)} required />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Input label="Quality (%)" type="number" step="0.1" min={0} max={100} value={formQuality} onChange={(e) => setFormQuality(Number(e.target.value))} required />
            <Input label="Delivery (%)" type="number" step="0.1" min={0} max={100} value={formDelivery} onChange={(e) => setFormDelivery(Number(e.target.value))} required />
            <Input label="Lead Time (Days)" type="number" min={1} max={365} value={formLeadTime} onChange={(e) => setFormLeadTime(Number(e.target.value))} required />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Tier</label>
              <select value={formTier} onChange={(e) => setFormTier(e.target.value)} className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-xs">
                <option value="Tier 1">Tier 1</option>
                <option value="Tier 2">Tier 2</option>
                <option value="Tier 3">Tier 3</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Risk Level</label>
              <select value={formRisk} onChange={(e) => setFormRisk(e.target.value as any)} className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-xs">
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Status</label>
              <select value={formStatus} onChange={(e) => setFormStatus(e.target.value as any)} className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-xs">
                <option value="Active">Active</option>
                <option value="Onboarding">Onboarding</option>
                <option value="Suspended">Suspended</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-zinc-100">
            <Button type="button" variant="outline" size="sm" onClick={() => setIsFormModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary" size="sm" isLoading={createMutation.isPending || updateMutation.isPending}>
              {editingSupplier ? 'Save Changes' : 'Create Supplier'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Confirmation Dialog for Deactivate */}
      <Modal
        isOpen={!!deactivateTarget}
        onClose={() => setDeactivateTarget(null)}
        title="Confirm Supplier Deactivation"
        description={`Are you sure you want to deactivate "${deactivateTarget?.name}"?`}
      >
        <div className="space-y-4">
          <p className="text-xs text-zinc-600">
            Deactivating this supplier marks them as Inactive so they are excluded from new AI supplier recommendations while preserving historical purchase orders.
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setDeactivateTarget(null)}>Cancel</Button>
            <Button
              variant="danger"
              size="sm"
              isLoading={deactivateMutation.isPending}
              onClick={() => deactivateTarget && deactivateMutation.mutate(deactivateTarget.id)}
            >
              Confirm Deactivate
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
