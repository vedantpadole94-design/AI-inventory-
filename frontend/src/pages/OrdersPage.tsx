/**
 * ═══════════════════════════════════════════════════════════════════
 * FILE: frontend/src/pages/OrdersPage.tsx
 * ═══════════════════════════════════════════════════════════════════
 * PURPOSE: Purchase Order Management, Workflow & ML Delay Prediction
 * ═══════════════════════════════════════════════════════════════════
 */

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  Plus,
  Search,
  Download,
  Eye,
  Pencil,
  Check,
  X,
  Ban,
  Truck,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { hasPermission } from '@/lib/permissions';
import { ordersApi, suppliersApi, forecastingApi } from '@/services/api';
import { OrderStatus, PurchaseOrder } from '@/types';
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

const STATUS_TABS: Array<{ label: string; value: string }> = [
  { label: 'All', value: '' },
  { label: 'Draft', value: 'Draft' },
  { label: 'Pending Approval', value: 'Pending Approval' },
  { label: 'Approved', value: 'Approved' },
  { label: 'In Transit', value: 'In Transit' },
  { label: 'Delivered', value: 'Delivered' },
  { label: 'Delayed', value: 'Delayed' },
  { label: 'Rejected', value: 'Rejected' },
  { label: 'Cancelled', value: 'Cancelled' },
];

export const OrdersPage: React.FC = () => {
  const { user } = useAuthStore();
  const queryClient = useQueryClient();

  const canCreate = hasPermission(user?.role, 'orders:create');
  const canApprove = hasPermission(user?.role, 'orders:approve');
  const canUpdateStatus = hasPermission(user?.role, 'orders:update_status');
  const canExport = hasPermission(user?.role, 'reports:export');
  const isWorker = user?.role === 'WORKER';

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [supplierFilter, setSupplierFilter] = useState('');
  const [commodityFilter, setCommodityFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortBy, setSortBy] = useState('order_date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const pageSize = 15;

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState<PurchaseOrder | null>(null);
  const [detailOrder, setDetailOrder] = useState<PurchaseOrder | null>(null);
  const [cancelTarget, setCancelTarget] = useState<PurchaseOrder | null>(null);

  // Create form state
  const [formSupplierId, setFormSupplierId] = useState<number>(1);
  const [formItemName, setFormItemName] = useState('');
  const [formCommodity, setFormCommodity] = useState('Semiconductor Silicon');
  const [formQuantity, setFormQuantity] = useState(100);
  const [formUnitPrice, setFormUnitPrice] = useState(250);
  const [formStatus, setFormStatus] = useState<OrderStatus>('Pending Approval');
  const [formExpectedDelivery, setFormExpectedDelivery] = useState('');

  const { data, isLoading, error } = useQuery({
    queryKey: ['orders-paginated', search, statusFilter, supplierFilter, commodityFilter, dateFrom, dateTo, sortBy, sortDir, page],
    queryFn: () =>
      ordersApi.getPaginated({
        search: search || undefined,
        status: statusFilter || undefined,
        supplier_id: supplierFilter ? Number(supplierFilter) : undefined,
        commodity: commodityFilter || undefined,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        sort_by: sortBy,
        sort_dir: sortDir,
        page,
        page_size: pageSize,
      }),
  });

  const { data: suppliers } = useQuery({
    queryKey: ['orders-suppliers-list'],
    queryFn: () => suppliersApi.getAll(),
  });

  const { data: commodities } = useQuery({
    queryKey: ['orders-commodities'],
    queryFn: () => forecastingApi.getCommodities(),
    enabled: !isWorker,
  });

  const invalidateOrders = () => {
    queryClient.invalidateQueries({ queryKey: ['orders-paginated'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
  };

  const createMutation = useMutation({
    mutationFn: (payload: Partial<PurchaseOrder>) => ordersApi.create(payload),
    onSuccess: () => {
      invalidateOrders();
      toast.success('Purchase order created');
      setIsAddModalOpen(false);
      setFormItemName('');
    },
    onError: (err: any) => toast.error('Creation failed', { description: err.message }),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: Partial<PurchaseOrder> }) => ordersApi.update(id, payload),
    onSuccess: () => {
      invalidateOrders();
      toast.success('Purchase order updated');
      setIsAddModalOpen(false);
      setEditingOrder(null);
    },
    onError: (err: any) => toast.error('Update failed', { description: err.message }),
  });

  const approveMutation = useMutation({
    mutationFn: (id: number) => ordersApi.approve(id),
    onSuccess: () => {
      invalidateOrders();
      toast.success('Purchase order approved');
    },
    onError: (err: any) => toast.error('Approval failed', { description: err.message }),
  });

  const rejectMutation = useMutation({
    mutationFn: (id: number) => ordersApi.reject(id),
    onSuccess: () => {
      invalidateOrders();
      toast.success('Purchase order rejected');
    },
    onError: (err: any) => toast.error('Rejection failed', { description: err.message }),
  });

  const cancelMutation = useMutation({
    mutationFn: (id: number) => ordersApi.cancel(id),
    onSuccess: () => {
      invalidateOrders();
      toast.success('Purchase order cancelled');
      setCancelTarget(null);
    },
    onError: (err: any) => toast.error('Cancellation failed', { description: err.message }),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: string }) => ordersApi.transitionStatus(id, status),
    onSuccess: () => {
      invalidateOrders();
      toast.success('Order status updated');
    },
    onError: (err: any) => toast.error('Status update failed', { description: err.message }),
  });

  const handleSaveOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (formQuantity <= 0 || formUnitPrice <= 0) {
      toast.error('Quantity and unit price must be positive.');
      return;
    }
    const payload: Partial<PurchaseOrder> = {
      commodity: formCommodity,
      quantity: Number(formQuantity),
      unit_price: Number(formUnitPrice),
      total_usd: Number(formQuantity) * Number(formUnitPrice),
      expected_delivery: formExpectedDelivery ? new Date(formExpectedDelivery).toISOString() : undefined,
    };
    if (editingOrder) {
      updateMutation.mutate({ id: editingOrder.id, payload });
    } else {
      createMutation.mutate({
        ...payload,
        supplier_id: Number(formSupplierId),
        item_name: formItemName.trim(),
        status: formStatus,
      });
    }
  };

  const openEditOrder = (order: PurchaseOrder) => {
    setEditingOrder(order);
    setFormSupplierId(order.supplier_id);
    setFormItemName(order.item_name);
    setFormCommodity(order.commodity || 'Semiconductor Silicon');
    setFormQuantity(order.quantity);
    setFormUnitPrice(order.unit_price || 0);
    setFormStatus(order.status);
    setFormExpectedDelivery(order.expected_delivery?.slice(0, 10) || '');
    setIsAddModalOpen(true);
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

  const statusBadgeVariant = (st: string): 'emerald' | 'indigo' | 'blue' | 'amber' | 'rose' | 'zinc' => {
    switch (st) {
      case 'Delivered': return 'emerald';
      case 'In Transit': return 'blue';
      case 'Approved': return 'indigo';
      case 'Pending Approval': return 'amber';
      case 'Delayed':
      case 'Rejected': return 'rose';
      default: return 'zinc';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-zinc-900">Purchase Orders Management</h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            {data ? `${data.total.toLocaleString()} orders · Draft → Pending Approval → Approved → In Transit → Delivered` : 'Procurement order lifecycle & delivery predictions'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {canExport && (
            <Button
              variant="outline"
              size="sm"
              icon={<Download className="w-3.5 h-3.5" />}
              onClick={() =>
                ordersApi
                  .exportCSV({
                    status: statusFilter || undefined,
                    supplier_id: supplierFilter || undefined,
                    commodity: commodityFilter || undefined,
                    date_from: dateFrom || undefined,
                    date_to: dateTo || undefined,
                  })
                  .then(() => toast.success('Purchase orders CSV exported'))
                  .catch((err) => toast.error('Export failed', { description: err.message }))
              }
            >
              Export CSV
            </Button>
          )}
          {canCreate && (
            <Button variant="primary" size="sm" icon={<Plus className="w-3.5 h-3.5" />} onClick={() => setIsAddModalOpen(true)}>
              Create Purchase Order
            </Button>
          )}
        </div>
      </div>

      {/* Status Filter Tabs */}
      <Card className="p-2">
        <div className="flex flex-wrap gap-1" role="tablist" aria-label="Filter orders by status">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.label}
              type="button"
              role="tab"
              aria-selected={statusFilter === tab.value}
              onClick={() => {
                setStatusFilter(tab.value);
                setPage(1);
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                statusFilter === tab.value ? 'bg-indigo-600 text-white shadow-sm' : 'text-zinc-600 hover:bg-zinc-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </Card>

      {/* Search & Attribute Filters */}
      <Card className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <Input
            placeholder="Search PO item or commodity..."
            icon={<Search className="w-4 h-4" />}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />

          <select
            value={supplierFilter}
            onChange={(e) => {
              setSupplierFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by supplier"
            className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-700"
          >
            <option value="">All Suppliers</option>
            {suppliers?.slice(0, 80).map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>

          <select
            value={commodityFilter}
            onChange={(e) => {
              setCommodityFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by commodity"
            className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-700"
          >
            <option value="">All Commodities</option>
            {commodities?.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <Input
            type="date"
            aria-label="Order date from"
            value={dateFrom}
            onChange={(e) => {
              setDateFrom(e.target.value);
              setPage(1);
            }}
          />

          <Input
            type="date"
            aria-label="Order date to"
            value={dateTo}
            onChange={(e) => {
              setDateTo(e.target.value);
              setPage(1);
            }}
          />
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
                <TableHeaderCell>PO ID</TableHeaderCell>
                <TableHeaderCell>Supplier &amp; Commodity</TableHeaderCell>
                <TableHeaderCell>
                  <button type="button" onClick={() => toggleSort('order_date')} className="inline-flex items-center gap-1">
                    Order / Expected <ArrowUpDown className="w-3 h-3" />
                  </button>
                </TableHeaderCell>
                <TableHeaderCell>Qty</TableHeaderCell>
                {!isWorker && (
                  <TableHeaderCell>
                    <button type="button" onClick={() => toggleSort('total_usd')} className="inline-flex items-center gap-1">
                      Amount <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </TableHeaderCell>
                )}
                <TableHeaderCell>Status</TableHeaderCell>
                <TableHeaderCell>ML Delivery Prediction</TableHeaderCell>
                <TableHeaderCell className="text-right">Workflow Actions</TableHeaderCell>
              </tr>
            </TableHead>
            <TableBody>
              {data.items.map((po) => (
                <TableRow key={po.id}>
                  <TableCell>
                    <span className="font-mono text-xs font-semibold text-indigo-700">
                      {po.po_number || `PO-${String(po.id).padStart(5, '0')}`}
                    </span>
                  </TableCell>
                  <TableCell>
                    <div className="font-medium text-zinc-900">{po.supplier_name || `Supplier #${po.supplier_id}`}</div>
                    <div className="text-[11px] text-zinc-400">{po.commodity} · {po.item_name}</div>
                  </TableCell>
                  <TableCell>
                    <div className="font-mono text-[11px] text-zinc-700">{(po.order_date || '').slice(0, 10)}</div>
                    <div className="font-mono text-[10px] text-zinc-400">
                      ETA: {po.expected_delivery ? po.expected_delivery.slice(0, 10) : '—'}
                    </div>
                  </TableCell>
                  <TableCell><span className="font-mono">{po.quantity.toLocaleString()}</span></TableCell>
                  {!isWorker && (
                    <TableCell>
                      <div className="font-mono font-semibold text-zinc-900">{formatCurrency(po.total_usd)}</div>
                      <div className="text-[10px] text-zinc-400">{po.payment_status}</div>
                    </TableCell>
                  )}
                  <TableCell>
                    <Badge variant={statusBadgeVariant(po.status)} size="sm">{po.status}</Badge>
                  </TableCell>
                  <TableCell>
                    {po.delay_probability !== undefined && po.delay_probability !== null ? (
                      <div>
                        <Badge
                          variant={po.delay_probability >= 0.6 ? 'rose' : po.delay_probability >= 0.35 ? 'amber' : 'emerald'}
                          size="sm"
                        >
                          {po.delivery_prediction || 'Predicted'} ({Math.round(po.delay_probability * 100)}%)
                        </Badge>
                      </div>
                    ) : (
                      <span className="text-[11px] text-zinc-400">—</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      <button type="button" onClick={() => setDetailOrder(po)} className="p-1 text-zinc-400 hover:text-indigo-600" title="View Details">
                        <Eye className="w-3.5 h-3.5" />
                      </button>

                      {canCreate && ['Draft', 'Pending Approval'].includes(po.status) && (
                        <button type="button" onClick={() => openEditOrder(po)} className="p-1 text-zinc-400 hover:text-indigo-600" title="Edit Order">
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {canUpdateStatus && po.status === 'Draft' && (
                        <button
                          type="button"
                          onClick={() => statusMutation.mutate({ id: po.id, status: 'Pending Approval' })}
                          className="px-2 py-0.5 text-[10px] rounded bg-amber-50 text-amber-700 hover:bg-amber-100 font-medium"
                        >
                          Submit for Approval
                        </button>
                      )}

                      {canApprove && po.status === 'Pending Approval' && (
                        <>
                          <button
                            type="button"
                            onClick={() => approveMutation.mutate(po.id)}
                            className="p-1 text-emerald-600 hover:bg-emerald-50 rounded"
                            title="Approve Order"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => rejectMutation.mutate(po.id)}
                            className="p-1 text-rose-600 hover:bg-rose-50 rounded"
                            title="Reject Order"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}

                      {canUpdateStatus && po.status === 'Approved' && (
                        <button
                          type="button"
                          onClick={() => statusMutation.mutate({ id: po.id, status: 'In Transit' })}
                          className="px-2 py-0.5 text-[10px] rounded bg-blue-50 text-blue-700 hover:bg-blue-100 font-medium inline-flex items-center gap-1"
                        >
                          <Truck className="w-3 h-3" /> Dispatch
                        </button>
                      )}

                      {canUpdateStatus && (po.status === 'In Transit' || po.status === 'Delayed') && (
                        <button
                          type="button"
                          onClick={() => statusMutation.mutate({ id: po.id, status: 'Delivered' })}
                          className="px-2 py-0.5 text-[10px] rounded bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-medium"
                        >
                          Mark Delivered
                        </button>
                      )}

                      {canApprove && !['Delivered', 'Cancelled', 'Rejected'].includes(po.status) && (
                        <button
                          type="button"
                          onClick={() => setCancelTarget(po)}
                          className="p-1 text-zinc-400 hover:text-rose-600"
                          title="Cancel Order"
                        >
                          <Ban className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          <div className="flex items-center justify-between text-xs text-zinc-500">
            <span>Page {data.page} of {data.total_pages} ({data.total.toLocaleString()} orders)</span>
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
          No purchase orders match the selected filters.
        </Card>
      )}

      {/* Create PO Modal */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => { setIsAddModalOpen(false); setEditingOrder(null); }}
        title={editingOrder ? `Edit ${editingOrder.po_number || 'Purchase Order'}` : 'Create Purchase Order'}
        description={editingOrder ? 'Update this draft or pending order before approval.' : 'Submit a new purchase order into the procurement workflow.'}
      >
        <form onSubmit={handleSaveOrder} className="space-y-3.5">
          {!editingOrder && <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1.5">Supplier</label>
            <select
              value={formSupplierId}
              onChange={(e) => setFormSupplierId(Number(e.target.value))}
              className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-xs"
              required
            >
              {suppliers?.filter((s) => s.status === 'Active').slice(0, 100).map((s) => (
                <option key={s.id} value={s.id}>{s.name} ({s.tier} · {s.country_code})</option>
              ))}
            </select>
          </div>}
          {editingOrder && <p className="text-xs text-zinc-600">Supplier: <span className="font-medium">{editingOrder.supplier_name}</span> · {editingOrder.item_name}</p>}
          <div className="grid grid-cols-2 gap-3">
            <Input label="Item Description" value={formItemName} onChange={(e) => setFormItemName(e.target.value)} required />
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Commodity</label>
              <select value={formCommodity} onChange={(e) => setFormCommodity(e.target.value)} className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-xs">
                {(commodities || ['Semiconductor Silicon', 'Lithium Carbonate', 'Copper Cathode']).map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Input label="Quantity" type="number" min={1} value={formQuantity} onChange={(e) => setFormQuantity(Number(e.target.value))} required />
            <Input label="Unit Price (USD)" type="number" step="0.01" min={0.01} value={formUnitPrice} onChange={(e) => setFormUnitPrice(Number(e.target.value))} required />
            <Input label="Expected Delivery" type="date" value={formExpectedDelivery} onChange={(e) => setFormExpectedDelivery(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3 items-center">
            {!editingOrder && <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Initial Workflow Status</label>
              <select value={formStatus} onChange={(e) => setFormStatus(e.target.value as OrderStatus)} className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-xs">
                <option value="Draft">Draft</option>
                <option value="Pending Approval">Pending Approval</option>
              </select>
            </div>}
            <div className="p-2.5 rounded-lg bg-zinc-50 border border-zinc-200 text-right">
              <p className="text-[10px] font-mono text-zinc-500">Total Commitment</p>
              <p className="text-sm font-bold font-mono text-zinc-900">{formatCurrency(formQuantity * formUnitPrice)}</p>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-zinc-100">
            <Button type="button" variant="outline" size="sm" onClick={() => { setIsAddModalOpen(false); setEditingOrder(null); }}>Cancel</Button>
            <Button type="submit" variant="primary" size="sm" isLoading={createMutation.isPending || updateMutation.isPending}>{editingOrder ? 'Save Changes' : 'Submit Order'}</Button>
          </div>
        </form>
      </Modal>

      {/* Order Details Modal */}
      <Modal
        isOpen={!!detailOrder}
        onClose={() => setDetailOrder(null)}
        title={`Order ${detailOrder?.po_number || ''}`}
        description={detailOrder?.supplier_name || ''}
      >
        {detailOrder && (
          <div className="space-y-2.5 text-xs">
            <div className="flex justify-between py-1 border-b border-zinc-100"><span className="text-zinc-500">Item</span><span className="font-medium">{detailOrder.item_name}</span></div>
            <div className="flex justify-between py-1 border-b border-zinc-100"><span className="text-zinc-500">Commodity</span><span>{detailOrder.commodity}</span></div>
            <div className="flex justify-between py-1 border-b border-zinc-100"><span className="text-zinc-500">Quantity</span><span className="font-mono">{detailOrder.quantity.toLocaleString()}</span></div>
            {!isWorker && (
              <>
                <div className="flex justify-between py-1 border-b border-zinc-100"><span className="text-zinc-500">Unit Price</span><span className="font-mono">{formatCurrency(detailOrder.unit_price || 0)}</span></div>
                <div className="flex justify-between py-1 border-b border-zinc-100"><span className="text-zinc-500">Total Amount</span><span className="font-mono font-bold">{formatCurrency(detailOrder.total_usd)}</span></div>
                <div className="flex justify-between py-1 border-b border-zinc-100"><span className="text-zinc-500">Payment Status</span><span>{detailOrder.payment_status}</span></div>
              </>
            )}
            <div className="flex justify-between py-1 border-b border-zinc-100"><span className="text-zinc-500">Status</span><Badge variant={statusBadgeVariant(detailOrder.status)} size="sm">{detailOrder.status}</Badge></div>
            <div className="flex justify-between py-1 border-b border-zinc-100"><span className="text-zinc-500">Order Date</span><span className="font-mono">{(detailOrder.order_date || '').slice(0, 10)}</span></div>
            <div className="flex justify-between py-1 border-b border-zinc-100"><span className="text-zinc-500">Expected Delivery</span><span className="font-mono">{detailOrder.expected_delivery ? detailOrder.expected_delivery.slice(0, 10) : '—'}</span></div>
            <div className="flex justify-between py-1"><span className="text-zinc-500">Actual Delivery</span><span className="font-mono">{detailOrder.actual_delivery ? detailOrder.actual_delivery.slice(0, 10) : 'Not delivered yet'}</span></div>
          </div>
        )}
      </Modal>

      {/* Cancel Order Confirmation */}
      <Modal
        isOpen={!!cancelTarget}
        onClose={() => setCancelTarget(null)}
        title="Confirm Order Cancellation"
        description={`Cancel ${cancelTarget?.po_number}?`}
      >
        <div className="space-y-4">
          <p className="text-xs text-zinc-600">This will mark the purchase order as Cancelled and record an audit event.</p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setCancelTarget(null)}>Keep Order</Button>
            <Button variant="danger" size="sm" isLoading={cancelMutation.isPending} onClick={() => cancelTarget && cancelMutation.mutate(cancelTarget.id)}>
              Confirm Cancel
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
