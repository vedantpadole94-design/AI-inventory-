/**
 * ═══════════════════════════════════════════════════════════════════
 * FILE: frontend/src/pages/InventoryPage.tsx
 * ═══════════════════════════════════════════════════════════════════
 * PURPOSE: Warehouse Inventory, Stock Transactions, Movements & Reorder Hub
 * ═══════════════════════════════════════════════════════════════════
 */

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  Plus,
  Search,
  Download,
  ArrowUpDown,
  AlertTriangle,
  History,
  Boxes,
  RefreshCw,
} from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { hasPermission } from '@/lib/permissions';
import { inventoryApi } from '@/services/api';
import { InventoryItem } from '@/types';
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
  TableCell,
} from '@/design-system/components/Table';

export const InventoryPage: React.FC = () => {
  const { user } = useAuthStore();
  const queryClient = useQueryClient();

  const canManage = hasPermission(user?.role, 'inventory:manage');
  const canAdjust = hasPermission(user?.role, 'inventory:adjust');

  const [activeTab, setActiveTab] = useState<'catalog' | 'movements' | 'recommendations'>('catalog');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [adjustItem, setAdjustItem] = useState<InventoryItem | null>(null);
  const [adjustType, setAdjustType] = useState<'IN' | 'OUT' | 'ADJUST'>('IN');
  const [adjustQty, setAdjustQty] = useState(25);
  const [adjustRef, setAdjustRef] = useState('');
  const [adjustReason, setAdjustReason] = useState('');

  // New material fields
  const [formName, setFormName] = useState('');
  const [formCategory, setFormCategory] = useState('Raw Materials');
  const [formCommodity, setFormCommodity] = useState('Semiconductor Silicon');
  const [formStock, setFormStock] = useState(100);
  const [formROP, setFormROP] = useState(40);
  const [formReorderQty, setFormReorderQty] = useState(150);
  const [formDailyDemand, setFormDailyDemand] = useState(5.0);
  const [formPrice, setFormPrice] = useState(50.0);
  const [formLocation, setFormLocation] = useState('Warehouse A-01');

  const { data: inventory, isLoading } = useQuery({
    queryKey: ['inventory', search, categoryFilter, statusFilter],
    queryFn: () =>
      inventoryApi.getAll({
        search: search || undefined,
        category: categoryFilter || undefined,
        status_filter: statusFilter || undefined,
      }),
  });

  const { data: movements, isLoading: movementsLoading } = useQuery({
    queryKey: ['inventory-movements'],
    queryFn: () => inventoryApi.getMovements({ limit: 100 }),
    enabled: activeTab === 'movements',
  });

  const { data: recommendations, isLoading: recsLoading } = useQuery({
    queryKey: ['inventory-recommendations'],
    queryFn: () => inventoryApi.getRecommendations(),
  });

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['inventory'] });
    queryClient.invalidateQueries({ queryKey: ['inventory-movements'] });
    queryClient.invalidateQueries({ queryKey: ['inventory-recommendations'] });
    queryClient.invalidateQueries({ queryKey: ['shell-alerts'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
  };

  const createMutation = useMutation({
    mutationFn: (data: Partial<InventoryItem>) => inventoryApi.create(data),
    onSuccess: () => {
      invalidateAll();
      toast.success('Material registered successfully');
      setIsAddModalOpen(false);
      setFormName('');
    },
    onError: (err: any) => toast.error('Creation failed', { description: err.message }),
  });

  const adjustMutation = useMutation({
    mutationFn: () => {
      if (!adjustItem) throw new Error('No material selected');
      return inventoryApi.adjust(adjustItem.id, {
        movement_type: adjustType,
        quantity: Number(adjustQty),
        reference: adjustRef || undefined,
        reason: adjustReason || undefined,
      });
    },
    onSuccess: (res) => {
      invalidateAll();
      toast.success(`Stock updated for ${res.item.item_name} (${res.movement.quantity_change >= 0 ? '+' : ''}${res.movement.quantity_change})`);
      setAdjustItem(null);
      setAdjustRef('');
      setAdjustReason('');
    },
    onError: (err: any) => toast.error('Stock adjustment failed', { description: err.message }),
  });

  const statusVariant = (st: string): 'emerald' | 'amber' | 'rose' | 'zinc' => {
    if (st === 'Healthy' || st === 'In Stock') return 'emerald';
    if (st === 'Low Stock') return 'amber';
    return 'rose';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-zinc-900">Inventory Management</h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Transactional warehouse stock control, movement ledger, and reorder recommendations
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            icon={<Download className="w-3.5 h-3.5" />}
            onClick={() =>
              inventoryApi
                .exportCSV({ category: categoryFilter || undefined, status_filter: statusFilter || undefined })
                .then(() => toast.success('Inventory CSV exported'))
                .catch((err) => toast.error('Export failed', { description: err.message }))
            }
          >
            Export CSV
          </Button>
          {canManage && (
            <Button variant="primary" size="sm" icon={<Plus className="w-3.5 h-3.5" />} onClick={() => setIsAddModalOpen(true)}>
              Add Material
            </Button>
          )}
        </div>
      </div>

      {/* Low Stock Banner */}
      {recommendations && recommendations.length > 0 && (
        <Card className="p-3.5 border-rose-200/80 bg-rose-50/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 text-xs text-rose-800">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>
              <strong>{recommendations.length} materials</strong> require replenishment attention based on demand velocity and supplier lead time.
            </span>
          </div>
          <Button variant="outline" size="sm" onClick={() => setActiveTab('recommendations')}>
            View Reorder Recommendations
          </Button>
        </Card>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-zinc-200 pb-2">
        {[
          { id: 'catalog', label: 'Materials Catalog', icon: <Boxes className="w-3.5 h-3.5" /> },
          { id: 'movements', label: 'Movement History', icon: <History className="w-3.5 h-3.5" /> },
          { id: 'recommendations', label: `Reorder Recommendations (${recommendations?.length || 0})`, icon: <RefreshCw className="w-3.5 h-3.5" /> },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id as any)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium transition-colors ${
              activeTab === tab.id ? 'bg-indigo-600 text-white' : 'bg-white text-zinc-600 border border-zinc-200 hover:bg-zinc-50'
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {activeTab === 'catalog' && (
        <>
          <Card className="p-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Input
                placeholder="Search material or commodity..."
                icon={<Search className="w-4 h-4" />}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-700"
              >
                <option value="">All Categories</option>
                <option value="Electronics">Electronics</option>
                <option value="Raw Materials">Raw Materials</option>
                <option value="Mechanical">Mechanical</option>
                <option value="Packaging">Packaging</option>
                <option value="Chemicals">Chemicals</option>
                <option value="Semiconductors">Semiconductors</option>
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-700"
              >
                <option value="">All Statuses</option>
                <option value="Healthy">Healthy</option>
                <option value="Low Stock">Low Stock</option>
                <option value="Critical">Critical</option>
                <option value="Out of Stock">Out of Stock</option>
              </select>
            </div>
          </Card>

          {isLoading ? (
            <Skeleton className="h-96 w-full rounded-xl" />
          ) : inventory && inventory.length > 0 ? (
            <Table>
              <TableHead>
                <tr>
                  <TableHeaderCell>Material ID</TableHeaderCell>
                  <TableHeaderCell>Material &amp; Commodity</TableHeaderCell>
                  <TableHeaderCell>Stock (Avail / Res)</TableHeaderCell>
                  <TableHeaderCell>Avg Daily Demand</TableHeaderCell>
                  <TableHeaderCell>Reorder Level / Qty</TableHeaderCell>
                  <TableHeaderCell>Supplier</TableHeaderCell>
                  <TableHeaderCell>Status</TableHeaderCell>
                  <TableHeaderCell>Last Updated</TableHeaderCell>
                  {canAdjust && <TableHeaderCell className="text-right">Action</TableHeaderCell>}
                </tr>
              </TableHead>
              <TableBody>
                {inventory.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell><span className="font-mono text-[11px] text-zinc-500">{item.material_code || `MAT-${item.id}`}</span></TableCell>
                    <TableCell>
                      <div className="font-semibold text-zinc-900">{item.item_name}</div>
                      <div className="text-[11px] text-zinc-400">{item.commodity} · {item.warehouse_location}</div>
                    </TableCell>
                    <TableCell>
                      <div className="font-mono font-bold text-zinc-900">{item.stock_level.toLocaleString()}</div>
                      <div className="text-[10px] font-mono text-zinc-500">
                        Avail: {item.available_stock ?? item.stock_level} · Res: {item.reserved_quantity ?? 0}
                      </div>
                    </TableCell>
                    <TableCell><span className="font-mono text-xs">{item.avg_daily_demand ?? 5}/day</span></TableCell>
                    <TableCell>
                      <div className="font-mono text-xs">ROP: {item.reorder_point}</div>
                      <div className="text-[10px] font-mono text-zinc-400">Order Qty: {item.reorder_quantity ?? item.reorder_point * 2}</div>
                    </TableCell>
                    <TableCell><span className="text-xs text-zinc-700">{item.supplier_name || 'Unassigned'}</span></TableCell>
                    <TableCell><Badge variant={statusVariant(item.status)} size="sm">{item.status}</Badge></TableCell>
                    <TableCell><span className="font-mono text-[11px] text-zinc-500">{(item.updated_at || '').slice(0, 10)}</span></TableCell>
                    {canAdjust && (
                      <TableCell className="text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          icon={<ArrowUpDown className="w-3 h-3" />}
                          onClick={() => {
                            setAdjustItem(item);
                            setAdjustType('IN');
                            setAdjustQty(25);
                          }}
                        >
                          Stock Tx
                        </Button>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <Card className="py-12 text-center text-xs text-zinc-500">No inventory materials match the active filters.</Card>
          )}
        </>
      )}

      {activeTab === 'movements' && (
        <Card>
          <CardHeader title="Inventory Movement Ledger" subtitle="Transactional stock-in, stock-out, and cycle count adjustments" />
          {movementsLoading ? (
            <Skeleton className="h-64 w-full" />
          ) : movements && movements.length > 0 ? (
            <Table>
              <TableHead>
                <tr>
                  <TableHeaderCell>Timestamp</TableHeaderCell>
                  <TableHeaderCell>Material</TableHeaderCell>
                  <TableHeaderCell>Type</TableHeaderCell>
                  <TableHeaderCell>Change</TableHeaderCell>
                  <TableHeaderCell>Stock Before → After</TableHeaderCell>
                  <TableHeaderCell>Reference / Reason</TableHeaderCell>
                  <TableHeaderCell>Performed By</TableHeaderCell>
                </tr>
              </TableHead>
              <TableBody>
                {movements.map((m) => (
                  <TableRow key={m.id}>
                    <TableCell><span className="font-mono text-[11px] text-zinc-500">{(m.created_at || '').slice(0, 16).replace('T', ' ')}</span></TableCell>
                    <TableCell><span className="font-medium text-zinc-900">{m.item_name}</span></TableCell>
                    <TableCell>
                      <Badge variant={m.movement_type === 'IN' ? 'emerald' : m.movement_type === 'OUT' ? 'rose' : 'indigo'} size="sm">
                        {m.movement_type}
                      </Badge>
                    </TableCell>
                    <TableCell><span className="font-mono font-semibold">{m.quantity_change >= 0 ? `+${m.quantity_change}` : m.quantity_change}</span></TableCell>
                    <TableCell><span className="font-mono text-xs">{m.previous_stock} → {m.new_stock}</span></TableCell>
                    <TableCell>
                      <div className="text-xs text-zinc-800">{m.reference || '—'}</div>
                      <div className="text-[11px] text-zinc-400">{m.reason}</div>
                    </TableCell>
                    <TableCell><span className="text-xs text-zinc-600">{m.performed_by_name}</span></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : <p className="py-8 text-center text-xs text-zinc-500">No inventory movements recorded.</p>}
        </Card>
      )}

      {activeTab === 'recommendations' && (
        <Card>
          <CardHeader title="Automated Reorder Recommendations" subtitle="Calculated from daily demand, current stock, reorder point, and supplier lead time" />
          {recsLoading ? (
            <Skeleton className="h-64 w-full" />
          ) : recommendations && recommendations.length > 0 ? (
            <Table>
              <TableHead>
                <tr>
                  <TableHeaderCell>Material</TableHeaderCell>
                  <TableHeaderCell>Supplier (Lead Time)</TableHeaderCell>
                  <TableHeaderCell>Current / ROP</TableHeaderCell>
                  <TableHeaderCell>Days of Cover</TableHeaderCell>
                  <TableHeaderCell>Recommended Order Qty</TableHeaderCell>
                  <TableHeaderCell>Urgency</TableHeaderCell>
                </tr>
              </TableHead>
              <TableBody>
                {recommendations.map((r: any) => (
                  <TableRow key={r.inventory_id}>
                    <TableCell>
                      <div className="font-semibold text-zinc-900">{r.item_name}</div>
                      <div className="text-[11px] font-mono text-zinc-400">{r.material_code} · {r.commodity}</div>
                    </TableCell>
                    <TableCell>{r.supplier_name} ({r.lead_time_days}d)</TableCell>
                    <TableCell><span className="font-mono">{r.current_stock} / {r.reorder_point}</span></TableCell>
                    <TableCell><span className="font-mono font-semibold text-rose-600">{r.days_of_cover} days</span></TableCell>
                    <TableCell><span className="font-mono font-bold text-indigo-700">{r.recommended_order_qty} units</span></TableCell>
                    <TableCell><Badge variant={r.urgency === 'Immediate' ? 'rose' : 'amber'} size="sm">{r.urgency} ({r.status})</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : <p className="py-8 text-center text-xs text-zinc-500">All materials have healthy stock coverage.</p>}
        </Card>
      )}

      {/* Transactional Stock Adjustment Modal */}
      <Modal
        isOpen={!!adjustItem}
        onClose={() => setAdjustItem(null)}
        title={`Stock Transaction: ${adjustItem?.item_name || ''}`}
        description={`Current Stock: ${adjustItem?.stock_level ?? 0} units (${adjustItem?.warehouse_location || ''})`}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            adjustMutation.mutate();
          }}
          className="space-y-3.5"
        >
          <div className="grid grid-cols-3 gap-2">
            {(['IN', 'OUT', 'ADJUST'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setAdjustType(t)}
                className={`p-2 rounded-lg border text-xs font-semibold ${
                  adjustType === t ? 'border-indigo-600 bg-indigo-50 text-indigo-700' : 'border-zinc-200 text-zinc-600'
                }`}
              >
                {t === 'IN' ? 'Stock In (+)' : t === 'OUT' ? 'Stock Out (-)' : 'Cycle Adjust (=)'}
              </button>
            ))}
          </div>
          <Input
            label={adjustType === 'ADJUST' ? 'New Exact Stock Level' : 'Transaction Quantity'}
            type="number"
            min={adjustType === 'ADJUST' ? 0 : 1}
            value={adjustQty}
            onChange={(e) => setAdjustQty(Number(e.target.value))}
            required
          />
          <Input label="Reference (PO / Work Order)" value={adjustRef} onChange={(e) => setAdjustRef(e.target.value)} placeholder="e.g. PO-06001 or CYCLE-104" />
          <Input label="Reason" value={adjustReason} onChange={(e) => setAdjustReason(e.target.value)} placeholder="Receipt verification or line issue" required />
          <div className="flex justify-end gap-2 pt-3 border-t border-zinc-100">
            <Button type="button" variant="outline" size="sm" onClick={() => setAdjustItem(null)}>Cancel</Button>
            <Button type="submit" variant="primary" size="sm" isLoading={adjustMutation.isPending}>Commit Transaction</Button>
          </div>
        </form>
      </Modal>

      {/* Add Material Modal */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title="Register New Inventory Material"
        description="Add a tracked SKU to warehouse stock management."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate({
              item_name: formName.trim(),
              category: formCategory,
              commodity: formCommodity,
              stock_level: Number(formStock),
              reorder_point: Number(formROP),
              reorder_quantity: Number(formReorderQty),
              avg_daily_demand: Number(formDailyDemand),
              unit_price: Number(formPrice),
              warehouse_location: formLocation,
            });
          }}
          className="space-y-3.5"
        >
          <Input label="Material Name" value={formName} onChange={(e) => setFormName(e.target.value)} required />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Category" value={formCategory} onChange={(e) => setFormCategory(e.target.value)} required />
            <Input label="Commodity" value={formCommodity} onChange={(e) => setFormCommodity(e.target.value)} required />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Input label="Initial Stock" type="number" min={0} value={formStock} onChange={(e) => setFormStock(Number(e.target.value))} required />
            <Input label="Reorder Level" type="number" min={0} value={formROP} onChange={(e) => setFormROP(Number(e.target.value))} required />
            <Input label="Reorder Qty" type="number" min={1} value={formReorderQty} onChange={(e) => setFormReorderQty(Number(e.target.value))} required />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Input label="Daily Demand" type="number" step="0.5" min={0} value={formDailyDemand} onChange={(e) => setFormDailyDemand(Number(e.target.value))} required />
            <Input label="Unit Price ($)" type="number" step="0.01" min={0} value={formPrice} onChange={(e) => setFormPrice(Number(e.target.value))} required />
            <Input label="Warehouse Bin" value={formLocation} onChange={(e) => setFormLocation(e.target.value)} required />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-zinc-100">
            <Button type="button" variant="outline" size="sm" onClick={() => setIsAddModalOpen(false)}>Cancel</Button>
            <Button type="submit" variant="primary" size="sm" isLoading={createMutation.isPending}>Register Material</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
