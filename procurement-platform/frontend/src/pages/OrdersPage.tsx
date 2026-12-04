/**
 * ═══════════════════════════════════════════════════════════════════
 * FILE: frontend/src/pages/OrdersPage.tsx
 * ═══════════════════════════════════════════════════════════════════
 * PURPOSE: Purchase Order Logistics and Spend Execution Tracker
 * WHY: Displays purchase orders, statuses (Delivered, In-Transit, Delayed),
 *      supplier linkages, and supports direct order placement for Owner.
 * USED BY: frontend/src/routes/index.tsx
 * ═══════════════════════════════════════════════════════════════════
 */

// ═══════════════════════════════════════════════════════════════════
// SECTION: Imports and Setup
// ═══════════════════════════════════════════════════════════════════

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ShoppingCart, Plus, Filter, Clock, CheckCircle2, AlertTriangle, Truck } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { ordersApi, suppliersApi } from '@/services/api';
import { PurchaseOrder } from '@/types';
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
  TableCell
} from '@/design-system/components/Table';
import { formatCurrency } from '@/lib/utils';

export const OrdersPage: React.FC = () => {
  const { user } = useAuthStore();
  const queryClient = useQueryClient();
  const isOwner = user?.role === 'OWNER';

  const [statusFilter, setStatusFilter] = useState('');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  // Form states
  const [formSupplierId, setFormSupplierId] = useState<number>(1);
  const [formItemName, setFormItemName] = useState('');
  const [formQuantity, setFormQuantity] = useState(100);
  const [formTotalUsd, setFormTotalUsd] = useState(25000);
  const [formStatus, setFormStatus] = useState('Pending');

  // Queries
  const { data: orders, isLoading: ordersLoading } = useQuery({
    queryKey: ['orders', statusFilter],
    queryFn: () => ordersApi.getAll({ status: statusFilter || undefined }),
  });

  const { data: suppliers } = useQuery({
    queryKey: ['suppliers-select'],
    queryFn: () => suppliersApi.getAll(),
  });

  // Create order mutation
  const createMutation = useMutation({
    mutationFn: (data: Partial<PurchaseOrder>) => ordersApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      toast.success('Purchase order created successfully');
      setIsAddModalOpen(false);
      setFormItemName('');
    },
    onError: (err: any) => toast.error('Order creation failed', { description: err.message }),
  });

  const handleCreateOrder = (e: React.FormEvent) => {
    e.preventDefault();
    createMutation.mutate({
      supplier_id: Number(formSupplierId),
      item_name: formItemName,
      quantity: Number(formQuantity),
      total_usd: Number(formTotalUsd),
      status: formStatus as any,
    });
  };

  const statusBadgeVariant = (st: string): 'emerald' | 'indigo' | 'blue' | 'amber' | 'rose' | 'zinc' => {
    switch (st) {
      case 'Delivered': return 'emerald';
      case 'Shipped': return 'blue';
      case 'Processing': return 'indigo';
      case 'Pending': return 'amber';
      case 'Delayed': return 'rose';
      default: return 'zinc';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-zinc-900">Purchase Orders</h1>
          <p className="text-xs text-zinc-500 mt-0.5">
            Active procurement orders, financial commitment, and logistics delivery timelines
          </p>
        </div>

        {isOwner && (
          <Button
            variant="primary"
            size="sm"
            icon={<Plus className="w-3.5 h-3.5" />}
            onClick={() => setIsAddModalOpen(true)}
          >
            Create Purchase Order
          </Button>
        )}
      </div>

      {/* Filter Bar */}
      <Card className="p-4">
        <div className="flex items-center gap-3">
          <label className="text-xs font-medium text-zinc-600">Filter Status:</label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs text-zinc-700 focus:outline-none focus:ring-1 focus:ring-indigo-600"
          >
            <option value="">All Statuses</option>
            <option value="Delivered">Delivered</option>
            <option value="Shipped">Shipped</option>
            <option value="Processing">Processing</option>
            <option value="Pending">Pending</option>
            <option value="Delayed">Delayed</option>
          </select>
        </div>
      </Card>

      {/* Orders Table */}
      {ordersLoading ? (
        <Skeleton className="h-96 w-full rounded-xl" />
      ) : orders && orders.length > 0 ? (
        <Table>
          <TableHead>
            <tr>
              <TableHeaderCell>Order ID</TableHeaderCell>
              <TableHeaderCell>Supplier</TableHeaderCell>
              <TableHeaderCell>Item Description</TableHeaderCell>
              <TableHeaderCell>Quantity</TableHeaderCell>
              <TableHeaderCell>Total Commitment</TableHeaderCell>
              <TableHeaderCell>Status</TableHeaderCell>
              <TableHeaderCell>Order Date</TableHeaderCell>
            </tr>
          </TableHead>
          <TableBody>
            {orders.map((po) => (
              <TableRow key={po.id}>
                <TableCell>
                  <span className="font-mono text-xs font-semibold text-indigo-700">
                    PO-{String(po.id).padStart(5, '0')}
                  </span>
                </TableCell>
                <TableCell>
                  <span className="font-medium text-zinc-900">{po.supplier_name || `Supplier #${po.supplier_id}`}</span>
                </TableCell>
                <TableCell>
                  <span className="text-zinc-800">{po.item_name}</span>
                </TableCell>
                <TableCell>
                  <span className="font-mono text-zinc-700">{new Intl.NumberFormat().format(po.quantity)} units</span>
                </TableCell>
                <TableCell>
                  <span className="font-mono font-semibold text-zinc-900">
                    {formatCurrency(po.total_usd)}
                  </span>
                </TableCell>
                <TableCell>
                  <Badge variant={statusBadgeVariant(po.status)} size="sm">
                    {po.status}
                  </Badge>
                </TableCell>
                <TableCell>
                  <span className="font-mono text-xs text-zinc-500">
                    {po.order_date ? po.order_date.slice(0, 10) : 'N/A'}
                  </span>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : (
        <Card className="py-12 text-center text-zinc-500 text-xs">
          No purchase orders found matching active filters.
        </Card>
      )}

      {/* Modal: Create PO */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title="Issue Purchase Order"
        description="Allocate procurement spend against a registered supplier contract."
      >
        <form onSubmit={handleCreateOrder} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1.5">Supplier</label>
            <select
              value={formSupplierId}
              onChange={(e) => setFormSupplierId(Number(e.target.value))}
              className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-700 focus:outline-none focus:ring-1 focus:ring-indigo-600"
              required
            >
              {suppliers?.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.tier})
                </option>
              ))}
            </select>
          </div>

          <Input
            label="Item Specification / Description"
            value={formItemName}
            onChange={(e) => setFormItemName(e.target.value)}
            placeholder="e.g. 3nm FinFET Wafer Cartridge"
            required
          />

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Order Quantity (Units)"
              type="number"
              value={formQuantity}
              onChange={(e) => setFormQuantity(Number(e.target.value))}
              required
            />
            <Input
              label="Total Cost (USD)"
              type="number"
              value={formTotalUsd}
              onChange={(e) => setFormTotalUsd(Number(e.target.value))}
              required
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-zinc-100">
            <Button type="button" variant="outline" size="sm" onClick={() => setIsAddModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={createMutation.isPending}>
              Issue Order
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
